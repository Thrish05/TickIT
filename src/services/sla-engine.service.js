import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { fast2smsService } from "./fast2sms.service.js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const SLA_DEFINITIONS_TABLE = "sla_definitions";
const SLA_TRACKING_TABLE = "sla_tracking";
const SLA_ALERTS_TABLE = "sla_alerts";
const TICKET_TABLE = "ticket_details";

/**
 * SLA Engine Service
 *
 * Features:
 * - Tracks time for tickets
 * - Checks deadlines
 * - Sends alerts
 * - Stores SLA results
 */
class SLAEngineService {
  constructor() {
    this.checkInterval = null;
  }

  /**
   * Calculate business hours between two timestamps
   */
  calculateBusinessHours(
    startTime,
    endTime,
    businessHoursStart = 9,
    businessHoursEnd = 17,
    businessDays = [1, 2, 3, 4, 5]
  ) {
    if (!startTime || !endTime) return 0;

    const start = new Date(startTime);
    const end = new Date(endTime);

    // If end is before start, return 0
    if (end <= start) return 0;

    let businessMinutes = 0;
    let current = new Date(start);

    while (current < end) {
      const dayOfWeek = current.getDay(); // 0 = Sunday, 1 = Monday, etc.
      const dayNumber = dayOfWeek === 0 ? 7 : dayOfWeek; // Convert to 1-7 (Mon-Sun)
      const hour = current.getHours();

      // Check if current time is within business hours
      if (
        businessDays.includes(dayNumber) &&
        hour >= businessHoursStart &&
        hour < businessHoursEnd
      ) {
        // Count this minute if it's before the end time
        businessMinutes++;
      }

      // Move to next minute
      current.setMinutes(current.getMinutes() + 1);
    }

    return businessMinutes;
  }

  /**
   * Calculate deadline from start time and duration (in minutes)
   */
  calculateDeadline(
    startTime,
    durationMinutes,
    businessHoursStart = 9,
    businessHoursEnd = 17,
    businessDays = [1, 2, 3, 4, 5]
  ) {
    if (!startTime || !durationMinutes) return null;

    const start = new Date(startTime);
    let remainingMinutes = durationMinutes;
    let current = new Date(start);

    // If we start outside business hours, jump to next business day start
    const startDayOfWeek = current.getDay();
    const startDayNumber = startDayOfWeek === 0 ? 7 : startDayOfWeek;
    const startHour = current.getHours();

    if (
      !businessDays.includes(startDayNumber) ||
      startHour < businessHoursStart ||
      startHour >= businessHoursEnd
    ) {
      // Find next business day
      let found = false;
      for (let i = 0; i < 7; i++) {
        const testDate = new Date(current);
        testDate.setDate(testDate.getDate() + i);
        const testDayOfWeek = testDate.getDay();
        const testDayNumber = testDayOfWeek === 0 ? 7 : testDayOfWeek;
        if (businessDays.includes(testDayNumber)) {
          // If it's today but before business hours, use today
          if (i === 0 && startHour < businessHoursStart) {
            current.setHours(businessHoursStart);
            current.setMinutes(0);
            current.setSeconds(0);
            current.setMilliseconds(0);
            found = true;
            break;
          }
          // Otherwise, use next business day
          if (i > 0 || startHour >= businessHoursEnd) {
            current.setDate(current.getDate() + (i === 0 ? 1 : i));
            current.setHours(businessHoursStart);
            current.setMinutes(0);
            current.setSeconds(0);
            current.setMilliseconds(0);
            found = true;
            break;
          }
        }
      }
      if (!found) {
        // Fallback: add 1 day and set to business hours start
        current.setDate(current.getDate() + 1);
        current.setHours(businessHoursStart);
        current.setMinutes(0);
        current.setSeconds(0);
        current.setMilliseconds(0);
      }
    }

    // Now count down the remaining minutes
    while (remainingMinutes > 0) {
      const dayOfWeek = current.getDay();
      const dayNumber = dayOfWeek === 0 ? 7 : dayOfWeek;
      const hour = current.getHours();

      // If it's a business day and within business hours, count down
      if (
        businessDays.includes(dayNumber) &&
        hour >= businessHoursStart &&
        hour < businessHoursEnd
      ) {
        remainingMinutes--;
      }

      // Move to next minute
      current.setMinutes(current.getMinutes() + 1);

      // If we've moved past business hours or to a non-business day, jump to next business day start
      const newDayOfWeek = current.getDay();
      const newDayNumber = newDayOfWeek === 0 ? 7 : newDayOfWeek;
      const newHour = current.getHours();

      if (newHour >= businessHoursEnd || !businessDays.includes(newDayNumber)) {
        // Find next business day
        let found = false;
        for (let i = 1; i < 7; i++) {
          const testDate = new Date(current);
          testDate.setDate(testDate.getDate() + i);
          const testDayOfWeek = testDate.getDay();
          const testDayNumber = testDayOfWeek === 0 ? 7 : testDayOfWeek;
          if (businessDays.includes(testDayNumber)) {
            current.setDate(current.getDate() + i);
            current.setHours(businessHoursStart);
            current.setMinutes(0);
            current.setSeconds(0);
            current.setMilliseconds(0);
            found = true;
            break;
          }
        }
        if (!found) {
          // Fallback: add 1 day and set to business hours start
          current.setDate(current.getDate() + 1);
          current.setHours(businessHoursStart);
          current.setMinutes(0);
          current.setSeconds(0);
          current.setMilliseconds(0);
        }
      }

      // Safety check to prevent infinite loops
      const elapsedMs = current.getTime() - start.getTime();
      const maxElapsedMs = durationMinutes * 10 * 60 * 1000; // Allow up to 10x duration
      if (elapsedMs > maxElapsedMs) {
        console.warn(
          `calculateDeadline: Safety break triggered. Elapsed: ${elapsedMs}ms, Max: ${maxElapsedMs}ms`
        );
        break;
      }
    }

    return current;
  }

  /**
   * Find the appropriate SLA definition for a ticket
   */
  async findSlaDefinition(ticket) {
    const { data, error } = await supabase
      .from(SLA_DEFINITIONS_TABLE)
      .select("*")
      .eq("is_active", true)
      .order("priority_max", { ascending: false }); // Check more specific SLAs first

    if (error) {
      console.error("Error fetching SLA definitions:", error);
      return null;
    }

    if (!data || data.length === 0) {
      console.warn("No active SLA definitions found");
      return null;
    }

    // Find matching SLA based on ticket properties
    for (const sla of data) {
      const priority = ticket.priority_id || ticket.priority || 3;
      const urgency = ticket.urgency_id || ticket.urgency || 3;
      const impact = ticket.impact_id || ticket.impact || 3;
      const categoryId = ticket.itilcategory_id || ticket.itilcategory_id;
      const typeId = ticket.type_id || ticket.type;

      // Check priority range
      if (priority < sla.priority_min || priority > sla.priority_max) continue;

      // Check urgency range
      if (urgency < sla.urgency_min || urgency > sla.urgency_max) continue;

      // Check impact range
      if (impact < sla.impact_min || impact > sla.impact_max) continue;

      // Check category if specified
      if (sla.category_ids && sla.category_ids.length > 0) {
        if (!categoryId || !sla.category_ids.includes(categoryId)) continue;
      }

      // Check type if specified
      if (sla.type_ids && sla.type_ids.length > 0) {
        if (!typeId || !sla.type_ids.includes(typeId)) continue;
      }

      return sla;
    }

    // Return default SLA if no match found
    return data[0];
  }

  /**
   * Initialize SLA tracking for a ticket
   */
  async initializeSlaTracking(ticketId, ticket) {
    try {
      // Check if tracking already exists
      const { data: existing } = await supabase
        .from(SLA_TRACKING_TABLE)
        .select("*")
        .eq("ticket_id", ticketId)
        .single();

      if (existing) {
        console.log(`SLA tracking already exists for ticket ${ticketId}`);
        return existing;
      }

      // Find appropriate SLA definition
      const slaDefinition = await this.findSlaDefinition(ticket);
      if (!slaDefinition) {
        console.warn(`No SLA definition found for ticket ${ticketId}`);
        return null;
      }

      const now = new Date();
      const responseDeadline = this.calculateDeadline(
        now,
        slaDefinition.response_time,
        slaDefinition.business_hours_start,
        slaDefinition.business_hours_end,
        slaDefinition.business_days
      );
      const resolutionDeadline = this.calculateDeadline(
        now,
        slaDefinition.resolution_time,
        slaDefinition.business_hours_start,
        slaDefinition.business_hours_end,
        slaDefinition.business_days
      );

      // Calculate initial time remaining (handles outside business hours case)
      const businessHoursStart = slaDefinition.business_hours_start || 9;
      const businessHoursEnd = slaDefinition.business_hours_end || 17;
      const businessDays = slaDefinition.business_days || [1, 2, 3, 4, 5];
      const currentDay = now.getDay();
      const currentDayNumber = currentDay === 0 ? 7 : currentDay;
      const currentHour = now.getHours();
      const isInBusinessHours =
        businessDays.includes(currentDayNumber) &&
        currentHour >= businessHoursStart &&
        currentHour < businessHoursEnd;

      // If outside business hours and deadline is far away, show SLA time
      let initialResponseRemaining = slaDefinition.response_time;
      let initialResolutionRemaining = slaDefinition.resolution_time;

      if (responseDeadline && !isInBusinessHours) {
        const businessHoursUntilDeadline = this.calculateBusinessHours(
          now,
          responseDeadline,
          businessHoursStart,
          businessHoursEnd,
          businessDays
        );
        if (businessHoursUntilDeadline > slaDefinition.response_time * 2) {
          initialResponseRemaining = slaDefinition.response_time;
        } else {
          initialResponseRemaining = Math.max(0, businessHoursUntilDeadline);
        }
      }

      if (resolutionDeadline && !isInBusinessHours) {
        const businessHoursUntilDeadline = this.calculateBusinessHours(
          now,
          resolutionDeadline,
          businessHoursStart,
          businessHoursEnd,
          businessDays
        );
        if (businessHoursUntilDeadline > slaDefinition.resolution_time * 2) {
          initialResolutionRemaining = slaDefinition.resolution_time;
        } else {
          initialResolutionRemaining = Math.max(0, businessHoursUntilDeadline);
        }
      }

      // Create SLA tracking record
      const { data, error } = await supabase
        .from(SLA_TRACKING_TABLE)
        .insert({
          ticket_id: ticketId,
          sla_definition_id: slaDefinition.id,
          started_at: now.toISOString(),
          response_deadline: responseDeadline?.toISOString(),
          resolution_deadline: resolutionDeadline?.toISOString(),
          time_remaining_response: initialResponseRemaining,
          time_remaining_resolution: initialResolutionRemaining,
        })
        .select()
        .single();

      if (error) {
        console.error(
          `Error initializing SLA tracking for ticket ${ticketId}:`,
          error
        );
        return null;
      }

      console.log(`✅ SLA tracking initialized for ticket ${ticketId}`);
      return data;
    } catch (error) {
      console.error(`Error in initializeSlaTracking:`, error);
      return null;
    }
  }

  /**
   * Update SLA tracking for a ticket
   */
  async updateSlaTracking(ticketId, ticket) {
    try {
      // Get current tracking
      const { data: tracking, error: fetchError } = await supabase
        .from(SLA_TRACKING_TABLE)
        .select("*, sla_definitions(*)")
        .eq("ticket_id", ticketId)
        .single();

      if (fetchError || !tracking) {
        // Initialize if doesn't exist
        return await this.initializeSlaTracking(ticketId, ticket);
      }

      // Find current SLA definition (may have changed)
      const currentSlaDefinition = await this.findSlaDefinition(ticket);
      const existingSlaDef = tracking.sla_definitions || {};

      // Check if SLA definition changed (ID or times)
      const slaDefinitionChanged =
        currentSlaDefinition &&
        (currentSlaDefinition.id !== existingSlaDef.id ||
          currentSlaDefinition.response_time !== existingSlaDef.response_time ||
          currentSlaDefinition.resolution_time !==
            existingSlaDef.resolution_time);

      const now = new Date();
      const startedAt = new Date(tracking.started_at);

      let responseDeadline = tracking.response_deadline
        ? new Date(tracking.response_deadline)
        : null;
      let resolutionDeadline = tracking.resolution_deadline
        ? new Date(tracking.resolution_deadline)
        : null;

      // Check if ticket was recently reassigned (within last 30 minutes)
      // If reassigned and response wasn't met, reset response deadline for new assignee
      // Extended window to catch reassignments that happened a bit ago
      const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);
      const { data: recentReassignment } = await supabase
        .from("escalation_history")
        .select("created_at, to_user_id")
        .eq("ticket_id", ticketId)
        .eq("escalation_type", "reassign")
        .gte("created_at", thirtyMinutesAgo.toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const wasRecentlyReassigned = recentReassignment !== null;
      const resolutionWasNotMet =
        !tracking.resolved_at || tracking.resolution_status !== "met";

      // If ticket was recently reassigned and resolution wasn't met, reset resolution deadline
      // Note: Response time is now same as resolution time (tickets are auto-assigned)
      if (
        wasRecentlyReassigned &&
        resolutionWasNotMet &&
        currentSlaDefinition
      ) {
        const reassignmentTime = new Date(recentReassignment.created_at);
        console.log(
          `Ticket ${ticketId} was reassigned at ${reassignmentTime.toISOString()}, resetting resolution deadline for new assignee`
        );

        // Calculate new resolution deadline from reassignment time
        let calculatedDeadline = this.calculateDeadline(
          reassignmentTime,
          currentSlaDefinition.resolution_time,
          currentSlaDefinition.business_hours_start || 9,
          currentSlaDefinition.business_hours_end || 17,
          currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
        );

        // If the calculated deadline is in the past, recalculate from current time
        // This ensures the new assignee gets a full SLA window
        if (calculatedDeadline && new Date(calculatedDeadline) < now) {
          console.log(
            `⚠️  Calculated deadline (${calculatedDeadline?.toISOString()}) is in the past, recalculating from current time`
          );
          calculatedDeadline = this.calculateDeadline(
            now,
            currentSlaDefinition.resolution_time,
            currentSlaDefinition.business_hours_start || 9,
            currentSlaDefinition.business_hours_end || 17,
            currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
          );
        }

        resolutionDeadline = calculatedDeadline;

        // Also reset response deadline (since response_time = resolution_time now)
        responseDeadline = this.calculateDeadline(
          reassignmentTime,
          currentSlaDefinition.resolution_time,
          currentSlaDefinition.business_hours_start || 9,
          currentSlaDefinition.business_hours_end || 17,
          currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
        );

        // If response deadline is also in the past, recalculate from current time
        if (responseDeadline && new Date(responseDeadline) < now) {
          responseDeadline = this.calculateDeadline(
            now,
            currentSlaDefinition.response_time,
            currentSlaDefinition.business_hours_start || 9,
            currentSlaDefinition.business_hours_end || 17,
            currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
          );
        }

        // Reset resolution status to pending (new assignee gets fresh start)
        // Clear resolved_at if it was set (since we're resetting)
        await supabase
          .from(SLA_TRACKING_TABLE)
          .update({
            resolution_deadline: resolutionDeadline?.toISOString(),
            response_deadline: responseDeadline?.toISOString(), // Also reset response (they're equal now)
            resolution_status: "pending",
            resolved_at: null, // Clear previous resolution since we're resetting
          })
          .eq("ticket_id", ticketId);

        console.log(
          `✅ Resolution deadline reset for reassigned ticket ${ticketId}. New deadline: ${resolutionDeadline?.toISOString()}`
        );
      }

      // Recalculate deadlines if SLA definition changed
      // Recalculate response deadline if not yet responded (no responded_at timestamp)
      // Recalculate resolution deadline if not yet resolved (no resolved_at timestamp)
      if (
        slaDefinitionChanged &&
        currentSlaDefinition &&
        !wasRecentlyReassigned
      ) {
        console.log(
          `SLA definition changed for ticket ${ticketId}, recalculating deadlines`
        );

        // Recalculate response deadline if ticket hasn't been responded to yet
        if (!tracking.responded_at) {
          responseDeadline = this.calculateDeadline(
            startedAt,
            currentSlaDefinition.response_time,
            currentSlaDefinition.business_hours_start || 9,
            currentSlaDefinition.business_hours_end || 17,
            currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
          );
        }

        // Recalculate resolution deadline if ticket hasn't been resolved yet
        if (!tracking.resolved_at) {
          resolutionDeadline = this.calculateDeadline(
            startedAt,
            currentSlaDefinition.resolution_time,
            currentSlaDefinition.business_hours_start || 9,
            currentSlaDefinition.business_hours_end || 17,
            currentSlaDefinition.business_days || [1, 2, 3, 4, 5]
          );
        }

        // Update SLA definition and deadlines
        await supabase
          .from(SLA_TRACKING_TABLE)
          .update({
            sla_definition_id: currentSlaDefinition.id,
            response_deadline: responseDeadline?.toISOString(),
            resolution_deadline: resolutionDeadline?.toISOString(),
          })
          .eq("ticket_id", ticketId);
      }

      // Use current SLA definition for calculations
      const slaDef = currentSlaDefinition || existingSlaDef;

      // Calculate elapsed time
      const totalElapsed = Math.floor((now - startedAt) / (1000 * 60)); // minutes
      const businessElapsed = this.calculateBusinessHours(
        startedAt,
        now,
        slaDef.business_hours_start || 9,
        slaDef.business_hours_end || 17,
        slaDef.business_days || [1, 2, 3, 4, 5]
      );

      // Check if ticket has been responded to
      // If we just reset the deadline due to reassignment, responded_at should be null
      // Note: Since tickets are auto-assigned, response is always instant, but we still track it
      let respondedAt =
        wasRecentlyReassigned && resolutionWasNotMet
          ? null // Reset responded_at if we just reset the deadline
          : tracking.responded_at
          ? new Date(tracking.responded_at)
          : null;

      // If we reset the deadline, start with pending status
      // Response will be set to "met" immediately since ticket is auto-assigned
      let responseStatus =
        wasRecentlyReassigned && resolutionWasNotMet
          ? "pending"
          : tracking.response_status;

      // Check if ticket has been resolved
      const status = ticket.status_id || ticket.status;
      let resolvedAt = tracking.resolved_at
        ? new Date(tracking.resolved_at)
        : null;
      let resolutionStatus = tracking.resolution_status;

      // Update response status
      // Check if ticket has been claimed/assigned (response is met when someone claims it)
      const isAssigned =
        ticket._users_id_assign && ticket._users_id_assign !== null;

      // If we just reset the deadline due to reassignment, don't mark as responded yet
      // Give the new assignee time to respond (though response is instant due to auto-assignment)
      if (wasRecentlyReassigned && resolutionWasNotMet) {
        // After reassignment, check if new assignee has responded
        // Only mark as responded if it's been assigned AND status is Processing+
        // AND it's been at least a few seconds since reassignment (to avoid immediate marking)
        const secondsSinceReassignment =
          (now - new Date(recentReassignment.created_at)) / 1000;
        if (isAssigned && status >= 2 && secondsSinceReassignment > 5) {
          // New assignee has claimed/responded
          respondedAt = now;
          responseStatus =
            responseDeadline && now <= responseDeadline ? "met" : "breached";
        } else if (responseDeadline && now > responseDeadline) {
          // New deadline has passed without response
          responseStatus = "breached";
        } else {
          // Still within new deadline, keep as pending
          responseStatus = "pending";
        }
      } else {
        // Normal flow (not recently reassigned)
        if (!respondedAt && (isAssigned || status >= 2)) {
          // Ticket is claimed/assigned OR status is Processing+ (responded)
          respondedAt = isAssigned && !respondedAt ? now : respondedAt || now;
          responseStatus =
            responseDeadline && now <= responseDeadline ? "met" : "breached";
        } else if (!respondedAt && responseDeadline && now > responseDeadline) {
          responseStatus = "breached";
        } else if (respondedAt && responseStatus === "pending") {
          responseStatus =
            responseDeadline && respondedAt <= responseDeadline
              ? "met"
              : "breached";
        }
      }

      // Update resolution status
      if (!resolvedAt && (status === 5 || status === 6)) {
        // Status 5 = Solved, 6 = Closed
        resolvedAt = now;
        resolutionStatus =
          resolutionDeadline && now <= resolutionDeadline ? "met" : "breached";
      } else if (
        !resolvedAt &&
        resolutionDeadline &&
        now > resolutionDeadline
      ) {
        resolutionStatus = "breached";
      } else if (resolvedAt && resolutionStatus === "pending") {
        resolutionStatus =
          resolutionDeadline && resolvedAt <= resolutionDeadline
            ? "met"
            : "breached";
      }

      // Calculate remaining time
      // The issue: When ticket is created outside business hours, deadline is pushed to next business day
      // But we should show the SLA time remaining, not the total time until next business day
      const businessHoursStart = slaDef.business_hours_start || 9;
      const businessHoursEnd = slaDef.business_hours_end || 17;
      const businessDays = slaDef.business_days || [1, 2, 3, 4, 5];

      // Check if we're currently in business hours
      const currentDay = now.getDay();
      const currentDayNumber = currentDay === 0 ? 7 : currentDay;
      const currentHour = now.getHours();
      const isInBusinessHours =
        businessDays.includes(currentDayNumber) &&
        currentHour >= businessHoursStart &&
        currentHour < businessHoursEnd;

      let timeRemainingResponse = null;
      let timeRemainingResolution = null;

      if (responseDeadline) {
        // Calculate business hours between now and deadline
        const businessHoursRemaining = this.calculateBusinessHours(
          now,
          responseDeadline,
          businessHoursStart,
          businessHoursEnd,
          businessDays
        );

        // Always use the calculated business hours remaining
        // This will correctly handle cases where ticket was created outside business hours
        timeRemainingResponse = Math.max(0, businessHoursRemaining);
      }

      if (resolutionDeadline) {
        // Calculate business hours between now and deadline
        const businessHoursRemaining = this.calculateBusinessHours(
          now,
          resolutionDeadline,
          businessHoursStart,
          businessHoursEnd,
          businessDays
        );

        // Always use the calculated business hours remaining
        timeRemainingResolution = Math.max(0, businessHoursRemaining);
      }

      // Update tracking record
      const { data, error } = await supabase
        .from(SLA_TRACKING_TABLE)
        .update({
          time_elapsed: totalElapsed,
          business_time_elapsed: businessElapsed,
          time_remaining_response: timeRemainingResponse,
          time_remaining_resolution: timeRemainingResolution,
          response_status: responseStatus,
          resolution_status: resolutionStatus,
          responded_at: respondedAt?.toISOString(),
          resolved_at: resolvedAt?.toISOString(),
          last_checked_at: now.toISOString(),
        })
        .eq("ticket_id", ticketId)
        .select("*, sla_definitions(*)")
        .single();

      if (error) {
        console.error(
          `Error updating SLA tracking for ticket ${ticketId}:`,
          error
        );
        return null;
      }

      return data;
    } catch (error) {
      console.error(`Error in updateSlaTracking:`, error);
      return null;
    }
  }

  /**
   * Check and send alerts for SLA deadlines
   */
  async checkAndSendAlerts(ticketId, tracking) {
    try {
      if (!tracking) return;

      // Get ticket to find assigned user
      // Use maybeSingle to handle cases where ticket might not exist
      const { data: ticket, error: ticketLookupError } = await supabase
        .from(TICKET_TABLE)
        .select("_users_id_assign")
        .eq("id", ticketId)
        .maybeSingle();

      if (ticketLookupError) {
        console.error(
          `❌ Error looking up ticket ${ticketId} for SLA alerts:`,
          ticketLookupError
        );
        return; // Can't send alerts if we can't find the ticket
      }

      if (!ticket) {
        console.log(
          `ℹ️  Ticket ${ticketId} not found in ticket_details - skipping SLA alerts`
        );
        return; // Ticket doesn't exist, skip alerts
      }

      const assignedUserId = ticket._users_id_assign || null;

      const now = new Date();
      const slaDef = tracking.sla_definitions || {};
      const responseDeadline = tracking.response_deadline
        ? new Date(tracking.response_deadline)
        : null;
      const resolutionDeadline = tracking.resolution_deadline
        ? new Date(tracking.resolution_deadline)
        : null;

      // Response deadline alerts DISABLED
      // User only wants resolution SLA breach alerts, not response SLA alerts
      // Response SLA tracking still happens for internal purposes, but no alerts are sent

      // Check resolution deadline alerts
      if (resolutionDeadline) {
        const resolutionTimeRemaining = tracking.time_remaining_resolution || 0;
        const resolutionTotal = slaDef.resolution_time || 0;
        const resolutionPercentRemaining =
          resolutionTotal > 0
            ? (resolutionTimeRemaining / resolutionTotal) * 100
            : 0;

        // Check for breach first (regardless of status - we want to alert when breach happens)
        if (now > resolutionDeadline && !tracking.resolved_at) {
          // Send ONLY ONE breach alert per ticket (to admin)
          // The deduplication in sendAlert will prevent duplicates
          // Only send to admin - team members will see it in their dashboard if assigned
          await this.sendAlert(
            ticketId,
            tracking.id,
            "breached",
            "resolution",
            `Resolution SLA breached! Deadline was ${resolutionDeadline.toLocaleString()}`,
            resolutionDeadline, // Pass the actual breach time (deadline)
            null // Admin alert only - one alert per ticket
          );

          // Automatically trigger reassignment if ticket hasn't been reassigned yet
          await this.handleAutomaticReassignment(
            ticketId,
            tracking,
            assignedUserId
          );
        }
        // Check for warning/critical thresholds only if status is pending
        else if (tracking.resolution_status === "pending") {
          // Check for warning threshold
          if (
            resolutionPercentRemaining <= slaDef.warning_threshold &&
            resolutionPercentRemaining > slaDef.critical_threshold
          ) {
            await this.sendAlert(
              ticketId,
              tracking.id,
              "warning",
              "resolution",
              `Resolution SLA warning: ${Math.round(
                resolutionTimeRemaining
              )} minutes remaining`,
              null,
              assignedUserId // Send to assigned team member
            );
          }

          // Check for critical threshold
          if (
            resolutionPercentRemaining <= slaDef.critical_threshold &&
            resolutionPercentRemaining > 0
          ) {
            await this.sendAlert(
              ticketId,
              tracking.id,
              "critical",
              "resolution",
              `Resolution SLA critical: ${Math.round(
                resolutionTimeRemaining
              )} minutes remaining`,
              null,
              assignedUserId // Send to assigned team member
            );
          }
        }
      }
    } catch (error) {
      console.error(`Error in checkAndSendAlerts:`, error);
    }
  }

  /**
   * Send an alert
   * @param {number} ticketId - Ticket ID
   * @param {number} trackingId - SLA tracking ID
   * @param {string} alertType - Type: warning, critical, breached
   * @param {string} category - Category: response, resolution
   * @param {string} message - Alert message
   * @param {Date|null} breachTime - For breach alerts, the actual time the breach occurred (deadline). For other alerts, use null.
   * @param {string|null} assignedUserId - User ID of assigned team member. null = admin alert.
   */
  async sendAlert(
    ticketId,
    trackingId,
    alertType,
    category,
    message,
    breachTime = null,
    assignedUserId = null
  ) {
    try {
      // Check for duplicate alerts
      // For breach alerts: Only ONE breach alert per ticket total (regardless of recipient)
      // For warning/critical alerts: Only send once per hour per recipient (to avoid spam)
      if (alertType === "breached") {
        // For breach alerts, check if ANY breach alert exists for this ticket (any recipient)
        // This ensures only ONE breach alert is created per ticket total
        const { data: existingBreachAlerts } = await supabase
          .from(SLA_ALERTS_TABLE)
          .select("id")
          .eq("ticket_id", ticketId)
          .eq("alert_type", "breached")
          .eq("alert_category", category)
          .limit(1);

        if (existingBreachAlerts && existingBreachAlerts.length > 0) {
          console.log(
            `⏭️  Skipping breach alert for ticket ${ticketId} - breach alert already exists for this ticket`
          );
          return;
        }
      } else {
        // For warning/critical alerts, check per recipient (once per hour)
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const { data: recentAlerts } = await supabase
          .from(SLA_ALERTS_TABLE)
          .select("id")
          .eq("ticket_id", ticketId)
          .eq("alert_type", alertType)
          .eq("alert_category", category)
          .eq("assigned_user_id", assignedUserId) // Check for same recipient
          .gte("sent_at", oneHourAgo.toISOString())
          .limit(1);

        if (recentAlerts && recentAlerts.length > 0) {
          console.log(
            `⏭️  Skipping ${alertType} alert for ticket ${ticketId} - alert sent recently (within 1 hour)`
          );
          return;
        }
      }

      // For breach alerts, store the actual breach time (deadline) in metadata
      // For other alerts, store current timestamp
      const breachTimestamp = breachTime
        ? new Date(breachTime).toISOString()
        : null;
      const metadata = {
        timestamp: new Date().toISOString(), // When alert was created
        ...(breachTimestamp && { breached_at: breachTimestamp }), // When breach actually occurred
      };

      // Create alert record
      const { data, error } = await supabase
        .from(SLA_ALERTS_TABLE)
        .insert({
          sla_tracking_id: trackingId,
          ticket_id: ticketId,
          alert_type: alertType,
          alert_category: category,
          message: message,
          is_read: false, // Mark as unread by default
          metadata: metadata,
          assigned_user_id: assignedUserId, // null = admin alert, user_id = team member alert
        })
        .select()
        .single();

      if (error) {
        console.error(`Error creating alert for ticket ${ticketId}:`, error);
        return;
      }

      console.log(`🚨 SLA Alert sent for ticket ${ticketId}: ${message}`);

      // Send SMS alert if phone number is available
      await this.sendSMSAlert(
        ticketId,
        alertType,
        category,
        message,
        assignedUserId
      );

      // TODO: Integrate with email/notification service
      // await this.sendEmailAlert(ticketId, alertType, category, message);
      // await this.sendSlackAlert(ticketId, alertType, category, message);

      return data;
    } catch (error) {
      console.error(`Error in sendAlert:`, error);
    }
  }

  /**
   * Send SMS alert for SLA breach/warning
   * @param {number} ticketId - Ticket ID
   * @param {string} alertType - Type: warning, critical, breached
   * @param {string} category - Category: response, resolution
   * @param {string} message - Alert message
   * @param {string|null} assignedUserId - User ID of assigned team member. null = admin alert.
   */
  async sendSMSAlert(
    ticketId,
    alertType,
    category,
    message,
    assignedUserId = null
  ) {
    try {
      // Check if SMS alerts are enabled (disabled by default to prevent accidental charges)
      if (process.env.ENABLE_SMS_ALERTS !== "true") {
        // SMS alerts are disabled - silently skip (no console log to avoid spam)
        return;
      }

      // Check if Fast2SMS is configured
      if (!fast2smsService.isConfigured()) {
        console.log("⚠️ Fast2SMS not configured. Skipping SMS alert.");
        return;
      }

      // Get ticket details for message formatting
      const { data: ticket } = await supabase
        .from(TICKET_TABLE)
        .select("id, name")
        .eq("id", ticketId)
        .single();

      // Determine recipient phone number
      let phoneNumber = null;
      let recipientName = null;

      if (assignedUserId) {
        // Get assigned user's phone number
        const { data: user } = await supabase
          .from("users")
          .select("user_id, full_name, phone_number")
          .eq("user_id", assignedUserId)
          .single();

        if (user && user.phone_number) {
          phoneNumber = user.phone_number;
          recipientName = user.full_name || "User";
        }
      } else {
        // Admin alert - get admin phone numbers
        // You can configure admin phone numbers in env or fetch from database
        const adminPhones = process.env.ADMIN_PHONE_NUMBERS?.split(",") || [];
        if (adminPhones.length > 0) {
          // Send to first admin phone (or send to all in bulk)
          phoneNumber = adminPhones[0].trim();
          recipientName = "Admin";
        }
      }

      if (!phoneNumber) {
        console.log(
          `⚠️ No phone number found for ticket ${ticketId} alert. Skipping SMS.`
        );
        return;
      }

      // Get SLA tracking for additional details
      const { data: slaTracking } = await supabase
        .from("sla_tracking")
        .select(
          "response_deadline, resolution_deadline, time_remaining_response, time_remaining_resolution"
        )
        .eq("ticket_id", ticketId)
        .single();

      // Format SMS message with more details
      const deadline =
        category === "response"
          ? slaTracking?.response_deadline
          : slaTracking?.resolution_deadline;

      const timeRemaining =
        category === "response"
          ? slaTracking?.time_remaining_response
          : slaTracking?.time_remaining_resolution;

      const smsMessage = fast2smsService.formatSLAAlertMessage({
        ticketId,
        alertType,
        category,
        message,
        ticketName: ticket?.name,
        deadline: deadline,
        timeRemaining: timeRemaining,
      });

      // Send SMS
      const smsResult = await fast2smsService.sendSMS(phoneNumber, smsMessage, {
        route: "q", // Quick transactional route
      });

      if (smsResult.success) {
        console.log(
          `📱 SMS alert sent to ${recipientName} (${phoneNumber}) for ticket ${ticketId}`
        );
      } else {
        console.error(`❌ Failed to send SMS alert:`, smsResult.error);
      }

      // Also send WhatsApp if enabled (check env variable)
      // WhatsApp gets full message with emojis (no cost concern)
      if (process.env.ENABLE_WHATSAPP_ALERTS === "true") {
        try {
          // Format WhatsApp message with emojis (full details)
          const whatsappMessage = fast2smsService.formatWhatsAppAlertMessage({
            ticketId,
            alertType,
            category,
            message,
            ticketName: ticket?.name,
            deadline: deadline,
            timeRemaining: timeRemaining,
          });

          const whatsappResult = await fast2smsService.sendWhatsApp(
            phoneNumber,
            whatsappMessage,
            {}
          );

          if (whatsappResult.success) {
            console.log(
              `💬 WhatsApp alert sent to ${recipientName} (${phoneNumber}) for ticket ${ticketId}`
            );
          } else {
            console.log(
              `⚠️ WhatsApp alert failed (non-critical): ${whatsappResult.error}`
            );
          }
        } catch (whatsappError) {
          console.log(
            `⚠️ WhatsApp alert error (non-critical): ${whatsappError.message}`
          );
        }
      }

      return smsResult;
    } catch (error) {
      console.error(
        `❌ Error sending SMS alert for ticket ${ticketId}:`,
        error.message
      );
      // Don't throw - SMS failure shouldn't break the alert system
      return { success: false, error: error.message };
    }
  }

  /**
   * Process SLA for a single ticket
   */
  async processTicketSla(ticketId) {
    try {
      // Check if this ticket is in solman_tickets (SAP tickets)
      // SAP tickets don't use SLA tracking - they're in a different table
      const { data: solmanTicket } = await supabase
        .from("solman_tickets")
        .select("id")
        .eq("id", ticketId)
        .maybeSingle();

      if (solmanTicket) {
        // This is a SAP ticket - skip SLA processing
        console.log(
          `ℹ️  Skipping SLA processing for SAP ticket ${ticketId} (solman_tickets table)`
        );
        return null;
      }

      // Get ticket data from ticket_details table
      const { data: ticket, error: ticketError } = await supabase
        .from(TICKET_TABLE)
        .select("*")
        .eq("id", ticketId)
        .single();

      if (ticketError || !ticket) {
        console.error(`Ticket ${ticketId} not found in ticket_details`);
        return null;
      }

      // Update SLA tracking
      const tracking = await this.updateSlaTracking(ticketId, ticket);

      // Check and send alerts
      if (tracking) {
        await this.checkAndSendAlerts(ticketId, tracking);
      }

      return tracking;
    } catch (error) {
      console.error(`Error processing SLA for ticket ${ticketId}:`, error);
      return null;
    }
  }

  /**
   * Process SLA for all active tickets
   */
  async processAllTicketsSla() {
    try {
      // Get all tickets (including closed/solved to keep SLA tracking up to date)
      // This ensures all tickets with SLA tracking are processed
      const { data: tickets, error } = await supabase
        .from(TICKET_TABLE)
        .select("id")
        .order("updated_at", { ascending: false });

      if (error) {
        console.error("Error fetching tickets:", error);
        return;
      }

      console.log(`Processing SLA for ${tickets.length} tickets...`);

      let processedCount = 0;
      let skippedCount = 0;

      for (const ticket of tickets) {
        try {
          const result = await this.processTicketSla(ticket.id);
          if (result) {
            processedCount++;
          } else {
            skippedCount++;
          }
          // Small delay to avoid overwhelming the database
          await new Promise((resolve) => setTimeout(resolve, 100));
        } catch (ticketError) {
          console.error(
            `Error processing ticket ${ticket.id}:`,
            ticketError.message
          );
          skippedCount++;
        }
      }

      console.log(
        `✅ SLA processing completed: ${processedCount} processed, ${skippedCount} skipped`
      );
    } catch (error) {
      console.error("Error in processAllTicketsSla:", error);
    }
  }

  /**
   * Get SLA status for a ticket
   */
  async getSlaStatus(ticketId) {
    try {
      const { data, error } = await supabase
        .from(SLA_TRACKING_TABLE)
        .select("*, sla_definitions(*)")
        .eq("ticket_id", ticketId)
        .single();

      if (error) {
        return null;
      }

      return data;
    } catch (error) {
      console.error(`Error getting SLA status for ticket ${ticketId}:`, error);
      return null;
    }
  }

  /**
   * Get all alerts for a ticket
   */
  async getTicketAlerts(ticketId) {
    try {
      const { data, error } = await supabase
        .from(SLA_ALERTS_TABLE)
        .select("*")
        .eq("ticket_id", ticketId)
        .order("sent_at", { ascending: false });

      if (error) {
        return [];
      }

      return data || [];
    } catch (error) {
      console.error(`Error getting alerts for ticket ${ticketId}:`, error);
      return [];
    }
  }

  /**
   * Handle automatic reassignment when SLA is breached
   * Only reassigns if ticket hasn't been reassigned before
   * NOTE: Solman tickets are excluded from SLA processing and automatic reassignment
   */
  async handleAutomaticReassignment(ticketId, tracking, currentAssigneeId) {
    try {
      // First, check if this is a Solman ticket - if so, skip entirely
      // Solman tickets don't have SLA tracking, so this should never be called for them
      // But we add this check as a safety measure
      const { data: solmanTicket } = await supabase
        .from("solman_tickets")
        .select("id")
        .eq("id", ticketId)
        .maybeSingle();

      if (solmanTicket) {
        // Solman tickets don't have SLA tracking or automatic reassignment
        console.log(
          `ℹ️  Skipping automatic reassignment for Solman ticket ${ticketId} (Solman tickets don't use SLA)`
        );
        return;
      }

      if (!currentAssigneeId) {
        console.log(
          `ℹ️  Ticket ${ticketId} has no assignee - skipping automatic reassignment`
        );
        return;
      }

      // Check if ticket has already been reassigned (prevent duplicate reassignments)
      const { data: existingReassignments } = await supabase
        .from("escalation_history")
        .select("id")
        .eq("ticket_id", ticketId)
        .eq("escalation_type", "reassign")
        .limit(1);

      if (existingReassignments && existingReassignments.length > 0) {
        console.log(
          `⏭️  Ticket ${ticketId} has already been reassigned - skipping automatic reassignment`
        );
        return;
      }

      // Get ticket from ticket_details table only (Solman tickets already excluded above)
      const { data: ticket, error: ticketError } = await supabase
        .from(TICKET_TABLE)
        .select("_groups_assign_id, status_id")
        .eq("id", ticketId)
        .maybeSingle();

      if (ticketError) {
        console.error(
          `❌ Error fetching ticket ${ticketId} from ticket_details:`,
          ticketError
        );
        return;
      }

      if (!ticket) {
        console.error(
          `❌ Ticket ${ticketId} not found in ticket_details for automatic reassignment`
        );
        return;
      }

      // Don't reassign if ticket is already solved or closed
      if (ticket.status_id === 5 || ticket.status_id === 6) {
        console.log(
          `ℹ️  Ticket ${ticketId} is already solved/closed - skipping automatic reassignment`
        );
        return;
      }

      const teamId = ticket._groups_assign_id || null;

      if (!teamId) {
        console.log(
          `ℹ️  Ticket ${ticketId} has no team assignment - skipping automatic reassignment`
        );
        return;
      }

      console.log(
        `🔄 Automatically reassigning ticket ${ticketId} due to SLA breach (team ${teamId})`
      );

      // Import ticket assignment service
      const { ticketAssignment } = await import(
        "./ticket-assignment.service.js"
      );

      // Reassign to least busy member of the same team
      const reassignmentResult = await ticketAssignment.assignTicketToMember(
        ticketId,
        teamId
      );

      if (reassignmentResult && reassignmentResult.assignedTo) {
        console.log(
          `✅ Ticket ${ticketId} automatically reassigned to ${reassignmentResult.assignedToName} (${reassignmentResult.assignedTo}) due to SLA breach`
        );

        // Get previous assignee name for notification
        let previousAssigneeName = currentAssigneeId;
        try {
          const { data: previousUser } = await supabase
            .from("users")
            .select("full_name, email")
            .eq("user_id", currentAssigneeId)
            .maybeSingle();
          if (previousUser) {
            previousAssigneeName =
              previousUser.full_name || previousUser.email || currentAssigneeId;
          }
        } catch (err) {
          console.error("Error fetching previous assignee name:", err);
        }

        // Log the automatic reassignment in escalation_history
        await supabase.from("escalation_history").insert({
          ticket_id: ticketId,
          from_user_id: currentAssigneeId,
          to_user_id: reassignmentResult.assignedTo,
          escalation_type: "reassign",
          reason: "Automatic reassignment due to SLA breach",
          created_at: new Date().toISOString(),
        });

        // Send notification to admin about automatic reassignment
        await this.sendAlert(
          ticketId,
          tracking.id,
          "breached",
          "resolution",
          `Ticket #${ticketId} was automatically reassigned from ${previousAssigneeName} to ${reassignmentResult.assignedToName} due to SLA breach`,
          null,
          null // Admin notification
        );
      } else {
        console.warn(
          `⚠️  Failed to automatically reassign ticket ${ticketId} - no available team member`
        );
      }
    } catch (error) {
      console.error(
        `❌ Error in automatic reassignment for ticket ${ticketId}:`,
        error
      );
      // Don't throw - this is a non-critical operation
    }
  }
}

export const slaEngine = new SLAEngineService();
