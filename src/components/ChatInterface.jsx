"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";

// ------------------------------
// Animation presets
// ------------------------------
const bubbleSpring = {
  type: "spring",
  stiffness: 320,
  damping: 28,
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.25, 0.46, 0.45, 0.94],
    },
  },
};

// ------------------------------
// Enhanced Markdown Renderer with Theme Support
// ------------------------------
const MarkdownRenderer = ({ children, isDark = false, isUser = false }) => (
  <ReactMarkdown
    components={{
      p: ({ node, ...props }) => (
        <p
          className={`mb-3 leading-relaxed ${
            isUser ? "text-white" : isDark ? "text-gray-300" : "text-gray-700"
          }`}
          {...props}
        />
      ),
      ul: ({ node, ...props }) => (
        <ul className="list-disc ml-5 mb-3 space-y-2" {...props} />
      ),
      ol: ({ node, ...props }) => (
        <ol className="list-decimal ml-5 mb-3 space-y-2" {...props} />
      ),
      li: ({ node, ...props }) => (
        <li className={isUser ? "text-white" : isDark ? "text-gray-300" : "text-gray-700"} {...props} />
      ),
      strong: ({ node, ...props }) => (
        <strong
          className={`font-semibold ${
            isUser ? "text-white" : isDark ? "text-gray-100" : "text-gray-900"
          }`}
          {...props}
        />
      ),
      em: ({ node, ...props }) => (
        <em
          className={`italic ${isUser ? "text-white" : isDark ? "text-gray-200" : "text-gray-800"}`}
          {...props}
        />
      ),
      code: ({ node, inline, ...props }) => (
        <code
          className={`${
            inline
              ? "px-2 py-1 rounded-md text-sm font-medium"
              : "block p-4 rounded-lg text-sm my-3"
          } ${
            isUser
              ? "bg-blue-500/30 border-blue-400/50 text-white"
              : isDark
              ? "bg-gray-800 border-gray-700 text-gray-200"
              : "bg-gradient-to-r from-gray-50 to-gray-100 border border-gray-200 text-gray-800"
          } font-mono`}
          {...props}
        />
      ),
      pre: ({ node, ...props }) => (
        <pre
          className={`${
            isUser
              ? "bg-blue-500/30 border-blue-400/50"
              : isDark
              ? "bg-gray-800 border-gray-700"
              : "bg-gradient-to-r from-gray-50 to-gray-100 border border-gray-200"
          } rounded-lg p-4 my-3 overflow-x-auto`}
          {...props}
        />
      ),
      a: ({ node, href, ...props }) => {
        // Check if this is a KB article link (starts with /kb/)
        const isKBLink = href?.startsWith('/kb/');
        return (
          <a
            className={`${
              isUser
                ? "text-blue-100 hover:text-white"
                : isDark
                ? "text-blue-400 hover:text-blue-300"
                : "text-blue-600 hover:text-blue-700"
            } font-medium underline underline-offset-2 transition-colors`}
            href={href}
            target={isKBLink ? "_blank" : undefined}
            rel={isKBLink ? "noopener noreferrer" : undefined}
            {...props}
          />
        );
      },
      blockquote: ({ node, ...props }) => (
        <blockquote
          className={`border-l-4 ${
            isUser
              ? "border-blue-300 text-white bg-blue-500/20"
              : isDark
              ? "border-blue-400 text-gray-300 bg-blue-900/20"
              : "border-blue-500 text-gray-600 bg-blue-50"
          } pl-4 my-3 italic py-2 rounded-r-lg`}
          {...props}
        />
      ),
      table: ({ node, ...props }) => (
        <table
          className={`w-full border-collapse ${
            isUser ? "border-blue-400/50" : isDark ? "border-gray-700" : "border-gray-300"
          } rounded-lg overflow-hidden my-4`}
          {...props}
        />
      ),
      th: ({ node, ...props }) => (
        <th
          className={`${
            isUser
              ? "bg-blue-500/30 border-blue-400/50 text-white"
              : isDark
              ? "bg-gray-800 border-gray-700 text-gray-200"
              : "bg-gradient-to-r from-gray-100 to-gray-200 border border-gray-300 text-gray-800"
          } px-4 py-3 text-left font-semibold`}
          {...props}
        />
      ),
      td: ({ node, ...props }) => (
        <td
          className={`${
            isUser
              ? "border-blue-400/50 text-white"
              : isDark
              ? "border-gray-700 text-gray-300"
              : "border-gray-300 text-gray-700"
          } border px-4 py-3`}
          {...props}
        />
      ),
    }}
  >
    {children}
  </ReactMarkdown>
);

// ------------------------------
// OPTIMIZED PROMPT ENGINE
// ------------------------------
const optimizeUserPrompt = (userMessage) => {
  const message = userMessage.toLowerCase().trim();

  // Ticket creation patterns
  if (
    /(create|make|submit|file|open|new).*(ticket|issue|request|problem)/.test(
      message
    ) ||
    /(can't|cannot|unable|not working|broken|issue with)/.test(message)
  ) {
    return {
      optimizedPrompt: `Create a comprehensive support ticket for the following issue: "${userMessage}". 

Please analyze the issue thoroughly and:
1. Extract all relevant details (symptoms, timing, impact, affected systems)
2. Determine appropriate category, priority, and urgency based on the issue description
3. Create a detailed ticket with:
   - Clear, descriptive title
   - Comprehensive description including problem statement, symptoms, impact, and any troubleshooting already attempted
   - Proper categorization and assignment to the correct support team
   - Accurate priority and urgency assessment

The ticket should be informative enough for support staff to understand and begin working on the issue immediately.`,
      intent: "create_ticket",
      context: "urgent_support",
    };
  }

  // Ticket status inquiry
  if (
    /(status|update|progress|where).*(ticket|request)/.test(message) ||
    /ticket.*#?(\d+)/.test(message) ||
    /(check|see|view).*(my|open).*(tickets|requests)/.test(message)
  ) {
    const ticketMatch = message.match(/ticket.*#?(\d+)/);
    const ticketId = ticketMatch ? ticketMatch[1] : null;

    return {
      optimizedPrompt: ticketId
        ? `Get detailed status and updates for ticket #${ticketId}. Include current status, assignee, last update, and next steps.`
        : `List all open/active tickets for the user with their current status, priority, and last updates. Provide summary and next actions.`,
      intent: "check_status",
      context: "ticket_inquiry",
      ticketId: ticketId,
    };
  }

  // VPN/Network issues
  if (
    /(vpn|network|wifi|internet|connect).*(issue|problem|not working|can't connect)/.test(
      message
    )
  ) {
    return {
      optimizedPrompt: `User is experiencing VPN/network connectivity issues: "${userMessage}". 
      Provide troubleshooting steps, check if there are known outages, and offer to create network support ticket if needed. 
      Include immediate workarounds.`,
      intent: "network_support",
      context: "urgent_technical",
    };
  }

  // Password/Account issues
  if (
    /(password|login|account|credentials).*(reset|forgot|expired|locked|not working)/.test(
      message
    )
  ) {
    return {
      optimizedPrompt: `User needs password/account assistance: "${userMessage}". 
      Provide secure reset process, expected timeline, and alternative access methods if available.`,
      intent: "account_support",
      context: "urgent_access",
    };
  }

  // Hardware issues
  if (
    /(printer|keyboard|mouse|monitor|laptop|hardware).*(not working|broken|issue)/.test(
      message
    )
  ) {
    return {
      optimizedPrompt: `Hardware issue reported: "${userMessage}". 
      Assess if it requires on-site support, remote troubleshooting, or replacement. 
      Provide immediate workarounds and expected resolution time.`,
      intent: "hardware_support",
      context: "technical_support",
    };
  }

  // Software issues
  if (
    /(software|application|app|program).*(install|update|not working|crash|error)/.test(
      message
    )
  ) {
    return {
      optimizedPrompt: `Software-related issue: "${userMessage}". 
      Determine if it requires installation, update, or troubleshooting. 
      Check compatibility and provide step-by-step guidance.`,
      intent: "software_support",
      context: "technical_support",
    };
  }

  // General inquiry
  return {
    optimizedPrompt: `User inquiry: "${userMessage}". 

Please provide a comprehensive, well-formatted, and highly informative response. Your response should:

1. **Answer the question directly** - Start with a clear, concise answer
2. **Provide detailed explanation** - Include context, background information, and the "why" behind your answer
3. **Use proper formatting** - Structure with headers (##, ###), bullet points, numbered lists, and emphasis where appropriate
4. **Include actionable steps** - If applicable, provide step-by-step instructions
5. **Add relevant resources** - Include links, contact information, or related documentation
6. **Suggest next steps** - Proactively suggest what the user should do next or related information they might find helpful
7. **Be thorough** - Don't give short answers; provide comprehensive information that fully addresses the inquiry

If the inquiry relates to IT support that requires a ticket, clearly explain when and how to create a ticket. Format your response using Markdown for clarity and readability.`,
    intent: "general_inquiry",
    context: "information",
  };
};

// ------------------------------
// KNOWLEDGE BASE RESPONSE FORMATTER
// ------------------------------
const formatKnowledgeBaseResponse = (articles, query) => {
  if (!articles || articles.length === 0) {
    return "## 📚 Knowledge Base\n\nNo relevant articles found.";
  }

  let response = `## 📚 Knowledge Base Articles\n\n`;
  response += `I found **${articles.length}** article(s) that might help with: *"${query}"*\n\n`;

  articles.forEach((article, index) => {
    const relevancePercent = Math.round((article.relevance_score || 0) * 100);
    const articleUrl = `/kb/${article.id}`;
    
    response += `### ${index + 1}. [${article.title}](${articleUrl})\n\n`;

    if (article.summary) {
      response += `${article.summary}\n\n`;
    }

    response += `**Category:** ${article.category || "General"}`;
    if (relevancePercent > 0) {
      response += ` | **Relevance:** ${relevancePercent}%`;
    }
    response += `\n\n`;
    response += `[📖 View Full Article →](${articleUrl})\n\n`;
  });

  response += `---\n\n`;
  response += `**Did any of these articles help resolve your issue?**\n\n`;
  response += `- ✅ **Yes, my issue is resolved**\n`;
  response += `- ❌ **No, I still need help** → I'll help you create a ticket\n`;

  return response;
};

// ------------------------------
// ENHANCED RESPONSE FORMATTER
// ------------------------------
const formatEnhancedResponse = (pipeline, userMessage, optimizedPrompt) => {
  if (!pipeline) {
    return `## Assistant Response

We are processing your request: **"${userMessage}"**.

Please wait while we gather accurate information.`;
  }

  // Enhanced Ticket Creation Response
  if (pipeline.ticket) {
    const ticket = pipeline.ticket;
    const priorityText = ["Low", "Medium", "High", "Critical", "Emergency"];

    return `## Ticket Created

### Details
**Ticket ID:** #${ticket.id || "Pending"}  
**Title:** ${ticket.name || userMessage}  
**Status:** New  
**Priority:** ${priorityText[ticket.priority - 1] || "Medium"}  
**Category:** ${ticket.category || "IT Support"}  
**Created:** ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}

### Service Level Agreement
- Initial Response: Within 2 business hours
- Target Resolution: ${getTargetResolution(ticket.priority)}
- Support Channel: ${
      ticket.category === "Network"
        ? "24/7 Network Team"
        : "Business Hours (9 AM - 6 PM)"
    }

### Next Steps
1. Confirmation email within 5 minutes
2. Support assignment within the next hour
3. First update expected within 2 hours`;
  }

  // Enhanced Ticket Status Response
  if (pipeline.ticketStatus) {
    const status = pipeline.ticketStatus;
    return `## Ticket #${status.id} - Status

### Current
**Title:** ${status.name}  
**Status:** ${getStatusBadge(status.status)}  
**Priority:** ${getPriorityBadge(status.priority)}  
**Assignee:** ${status.assignee || "Awaiting Assignment"}  
**Last Updated:** ${status.lastUpdate || "Just now"}  
**Created:** ${status.createdDate || "Recently"}

### Progress
${getProgressTimeline(status.status)}

### Recommended Actions
${getStatusRecommendations(status.status)}

### Contacts
- Email: ${
      status.assignee
        ? status.assignee.toLowerCase().replace(" ", ".") + "@company.com"
        : "support@company.com"
    }
- Phone: Ext. 4357 (HELP)`;
  }

  // Multiple Tickets Response
  if (pipeline.multipleTickets) {
    const tickets = pipeline.multipleTickets;
    const openTickets = tickets.filter(
      (t) => t.status !== "closed" && t.status !== "solved"
    );

    return `## Your Tickets

### Overview
**Total Tickets:** ${tickets.length}  
**Active Tickets:** ${openTickets.length}  
**Requiring Attention:** ${openTickets.filter((t) => t.priority >= 4).length}

${
  openTickets.length > 0
    ? `
### Active Tickets (${openTickets.length})
${openTickets
  .map(
    (ticket, index) => `
#### ${index + 1}. #${ticket.id} - ${ticket.name}
- Status: ${getStatusBadge(ticket.status)}
- Priority: ${getPriorityBadge(ticket.priority)}
- Last Update: ${ticket.lastUpdate}
- Age: ${getTicketAge(ticket.createdDate)}
- Action: \`Check status #${ticket.id}\`
`
  )
  .join("\n")}
`
    : "### No Active Tickets"
}

### Quick Actions
- Check specific ticket: \`status #123\`
- Create new ticket: \`I need help with...\`
- Urgent support: \`Call 1-800-IT-SUPPORT\``;
  }

  // Check if there's a message from the pipeline result (e.g., general query response)
  if (pipeline?.result?.message) {
    // Return the AI-generated message directly (should already be well-formatted)
    return pipeline.result.message;
  }

  // Default AI Response with Context
  return `## Assistant Response

Request processed for: **"${userMessage}"**

### Completed
${getAccomplishmentsBasedOnIntent(optimizedPrompt.intent)}

### Next Steps
${getNextStepsBasedOnContext(optimizedPrompt.context)}

### Suggestions
${getProactiveSuggestions(optimizedPrompt.intent)}

Need more help? Reply with details.`;
};

// ------------------------------
// HELPER FUNCTIONS
// ------------------------------
const getStatusBadge = (status) => {
  const statusMap = {
    new: "New",
    pending: "Pending",
    "in progress": "In Progress",
    solved: "Solved",
    closed: "Closed",
  };
  return statusMap[status?.toLowerCase()] || String(status || "");
};

const getPriorityBadge = (priority) => {
  const priorityMap = {
    1: "Low",
    2: "Medium",
    3: "High",
    4: "Critical",
    5: "Emergency",
  };
  return priorityMap[priority] || "Medium";
};

const getTargetResolution = (priority) => {
  const resolutionMap = {
    1: "5 business days",
    2: "3 business days",
    3: "24 business hours",
    4: "8 business hours",
    5: "4 business hours",
  };
  return resolutionMap[priority] || "3 business days";
};

const getProgressTimeline = (status) => {
  const timelines = {
    new: "- Ticket logged\n- Next: Assignment within 1 hour",
    pending:
      "- Assigned to team\n- Waiting for your response\n- Next: Update upon your reply",
    "in progress":
      "- Technical analysis completed\n- Implementing solution\n- Next: Resolution expected within 24h",
    solved:
      "- Solution implemented\n- Pending your confirmation\n- Next: Auto-close in 48 hours",
  };
  return (
    timelines[status?.toLowerCase()] ||
    "- Analysis in progress\n- Next update expected soon"
  );
};

const getStatusRecommendations = (status) => {
  const recommendations = {
    new: "- Call support if urgent (Ext. 4357)\n- Monitor email for assignment notice\n- First contact expected within 2h",
    pending:
      "- Check your email for our questions\n- Reply promptly to avoid delays\n- Message if unclear",
    "in progress":
      "- No action needed\n- Next update within 24 hours\n- Contact us if situation worsens",
    solved:
      "- Test the solution\n- Reply to ticket with results\n- Ticket closes automatically in 48h",
  };
  return (
    recommendations[status?.toLowerCase()] ||
    "- Keep communication open\n- Monitor for updates\n- Escalate if urgent"
  );
};

const getTicketAge = (createdDate) => {
  if (!createdDate) return "Recent";
  return "2 days"; // Simplified - implement actual date calculation
};

const getAccomplishmentsBasedOnIntent = (intent) => {
  const accomplishments = {
    create_ticket:
      "- Analyzed issue severity and impact\n- Categorized and prioritized appropriately\n- Prepared ticket details\n- Initiated support workflow",
    check_status:
      "- Retrieved latest ticket information\n- Analyzed current progress and blockers\n- Identified next milestones\n- Prepared status summary",
    network_support:
      "- Checked network status and outages\n- Prepared troubleshooting procedures\n- Ready to escalate if needed\n- Provided workaround options",
    account_support:
      "- Verified security protocols\n- Prepared account recovery process\n- Estimated resolution timeline\n- Provided alternative access options",
    general_inquiry:
      "- Researched relevant information\n- Compiled comprehensive response\n- Prepared actionable recommendations\n- Focused on your specific needs",
  };
  return (
    accomplishments[intent] ||
    "- ✅ Processed your request\n- 📊 Gathered relevant information\n- 💡 Prepared helpful response\n- 🎯 Ready to assist further"
  );
};

const getNextStepsBasedOnContext = (context) => {
  const nextSteps = {
    urgent_support:
      "1. **Immediate:** Monitor email for ticket confirmation\n2. **Within 1h:** Support team assignment\n3. **Within 2h:** First technical contact\n4. **Ongoing:** Regular updates every 4h",
    ticket_inquiry:
      "1. **Immediate:** Review status details above\n2. **Optional:** Contact assignee for clarification\n3. **Follow-up:** Check back in 4-6 hours\n4. **Escalate:** If no progress in 24h",
    urgent_technical:
      "1. **Now:** Try provided workarounds\n2. **Within 30m:** Technical team engagement\n3. **Within 2h:** Initial diagnosis complete\n4. **Ongoing:** Hourly updates",
    urgent_access:
      "1. **Immediate:** Check email for reset link\n2. **Within 15m:** Account access restored\n3. **Within 1h:** Full functionality\n4. **Follow-up:** Security review",
    technical_support:
      "1. **Now:** Review troubleshooting steps\n2. **Within 2h:** Technical assessment\n3. **Within 4h:** Solution implementation\n4. **Within 24h:** Resolution confirmation",
  };
  return (
    nextSteps[context] ||
    "1. **Review** the information provided\n2. **Implement** any recommended actions\n3. **Monitor** for updates or changes\n4. **Follow up** if needed"
  );
};

const getProactiveSuggestions = (intent) => {
  const suggestions = {
    create_ticket:
      "- Monitor ticket # for future reference\n- Set reminder to check status in 4 hours\n- Save support number: 1-800-IT-SUPPORT\n- Document similar issues",
    check_status:
      "- Schedule follow-up for tomorrow\n- Contact assignee if urgent clarification needed\n- Update your team on progress\n- Prepare any needed information",
    network_support:
      "- Bookmark network status page\n- Save mobile hotspot as backup\n- Test alternative connections\n- Know emergency contact procedures",
    account_support:
      "- Update password manager\n- Set up 2FA if not already\n- Save security team contact\n- Review account access logs",
    general_inquiry:
      "- Bookmark this information\n- Consider related training\n- Apply learnings immediately\n- Reach out for clarification",
  };
  return (
    suggestions[intent] ||
    "- Document this interaction\n- Apply insights gained\n- Follow up if needed\n- Learn more about this topic"
  );
};

// ------------------------------
// Chat History Management (Multiple Sessions)
// ------------------------------
const CHAT_SESSIONS_KEY = "tickit_chat_sessions";
const MAX_CHAT_SESSIONS = 50; // Maximum number of chat sessions to keep
const MAX_MESSAGES_PER_CHAT = 200; // Maximum messages per chat session

// Chat session structure: { id, title, messages, createdAt, updatedAt }

const generateChatTitle = (firstMessage) => {
  if (!firstMessage || !firstMessage.content) return "New Chat";
  const content = firstMessage.content.trim();
  // Use first 50 characters as title, or first sentence
  const title =
    content.length > 50 ? content.substring(0, 50) + "..." : content;
  return title;
};

const getAllChatSessions = () => {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem(CHAT_SESSIONS_KEY);
    if (saved) {
      const sessions = JSON.parse(saved);
      return Array.isArray(sessions) ? sessions : [];
    }
  } catch (error) {
    console.error("Error loading chat sessions:", error);
  }
  return [];
};

const saveChatSession = (sessionId, messages, title = null) => {
  if (typeof window === "undefined") return;
  try {
    const sessions = getAllChatSessions();
    const existingIndex = sessions.findIndex((s) => s.id === sessionId);

    // Generate title from first user message if not provided
    let chatTitle = title;
    if (!chatTitle && messages.length > 0) {
      const firstUserMessage = messages.find((m) => m.role === "user");
      chatTitle = firstUserMessage
        ? generateChatTitle(firstUserMessage)
        : "New Chat";
    }

    const sessionData = {
      id: sessionId,
      title: chatTitle || "New Chat",
      messages: messages.slice(-MAX_MESSAGES_PER_CHAT), // Limit messages per chat
      createdAt:
        existingIndex >= 0
          ? sessions[existingIndex].createdAt
          : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      sessions[existingIndex] = sessionData;
    } else {
      sessions.unshift(sessionData); // Add new sessions at the beginning
      // Keep only the most recent N sessions
      if (sessions.length > MAX_CHAT_SESSIONS) {
        sessions.splice(MAX_CHAT_SESSIONS);
      }
    }

    // Sort by updatedAt (most recent first)
    sessions.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(sessions));
    return sessionData;
  } catch (error) {
    console.error("Error saving chat session:", error);
    return null;
  }
};

const deleteChatSession = (sessionId) => {
  if (typeof window === "undefined") return false;
  try {
    const sessions = getAllChatSessions();
    const filtered = sessions.filter((s) => s.id !== sessionId);
    localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(filtered));
    return true;
  } catch (error) {
    console.error("Error deleting chat session:", error);
    return false;
  }
};

const clearAllChatSessions = () => {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CHAT_SESSIONS_KEY);
    return true;
  } catch (error) {
    console.error("Error clearing chat sessions:", error);
    return false;
  }
};

// ------------------------------
// Main Component
// ------------------------------
export default function ChatInterface() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [assistantTyping, setAssistantTyping] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [currentChatId, setCurrentChatId] = useState(null);
  const [chatSessions, setChatSessions] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const textareaRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Load theme preference and chat sessions from localStorage on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem("chatTheme");
    if (savedTheme === "dark") {
      setIsDark(true);
    }

    // Load chat sessions
    const sessions = getAllChatSessions();
    setChatSessions(sessions);

    // Load the most recent chat if available
    if (sessions.length > 0) {
      const mostRecent = sessions[0];
      setCurrentChatId(mostRecent.id);
      setMessages(mostRecent.messages || []);
      setTimeout(() => {
        scrollToBottom();
      }, 100);
    } else {
      // Create a new chat session
      const newChatId = `chat_${Date.now()}`;
      setCurrentChatId(newChatId);
    }
  }, []);

  // Save theme preference to localStorage
  useEffect(() => {
    localStorage.setItem("chatTheme", isDark ? "dark" : "light");
  }, [isDark]);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (messages.length > 0 && currentChatId) {
      saveChatSession(currentChatId, messages);
      // Update chat sessions list
      const updatedSessions = getAllChatSessions();
      setChatSessions(updatedSessions);
    }
  }, [messages, currentChatId]);

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  const handleNewChat = () => {
    // Reset all loading/typing states
    setIsLoading(false);
    setAssistantTyping(false);

    const newChatId = `chat_${Date.now()}`;
    setCurrentChatId(newChatId);
    setMessages([]);
    setInput("");
    setShowClearConfirm(false);
    setTimeout(() => {
      scrollToBottom();
    }, 100);
  };

  const handleSelectChat = (chatId) => {
    // Reset all loading/typing states when switching chats
    setIsLoading(false);
    setAssistantTyping(false);

    const session = chatSessions.find((s) => s.id === chatId);
    if (session) {
      setCurrentChatId(chatId);
      setMessages(session.messages || []);
      setShowClearConfirm(false);
      setTimeout(() => {
        scrollToBottom();
      }, 100);
    }
  };

  const handleDeleteChat = (chatId, e) => {
    e.stopPropagation();
    if (deleteChatSession(chatId)) {
      const updatedSessions = getAllChatSessions();
      setChatSessions(updatedSessions);

      // If deleted chat was current, switch to most recent or create new
      if (chatId === currentChatId) {
        if (updatedSessions.length > 0) {
          handleSelectChat(updatedSessions[0].id);
        } else {
          handleNewChat();
        }
      }
    }
  };

  const handleClearHistory = () => {
    if (showClearConfirm) {
      clearAllChatSessions();
      setChatSessions([]);
      setMessages([]);
      setCurrentChatId(`chat_${Date.now()}`);
      setShowClearConfirm(false);
    } else {
      setShowClearConfirm(true);
      setTimeout(() => setShowClearConfirm(false), 3000);
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, assistantTyping, isLoading]);

  useEffect(() => {
    if (!textareaRef.current) return;
    const el = textareaRef.current;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 150) + "px";
  }, [input]);

  function scrollToBottom() {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    // Optimize the user prompt
    const { optimizedPrompt, intent, context } = optimizeUserPrompt(trimmed);

    const userMessage = {
      id: Date.now(),
      role: "user",
      content: trimmed,
    };
    setMessages((m) => [...m, userMessage]);
    setInput("");
    setIsLoading(true);
    setAssistantTyping(true);

    try {
      const res = await fetch("/api/chatreq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed, // Send raw user message - the pipeline will handle optimization
          user_email: 8,
          intent: intent,
          context: context,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Request failed");
      }

      // Debug: Log the response structure
      console.log("📥 API Response:", {
        action: data.pipeline?.action,
        hasKbArticles: !!data.pipeline?.kb_articles,
        kbArticlesCount: data.pipeline?.kb_articles?.length,
        resultAction: data.pipeline?.result?.action,
        fullPipeline: data.pipeline,
      });

      // Use enhanced response formatter with optimized prompt info
      let formatted;
      let kbArticles = null;

      try {
        // Check if this is a knowledge base response
        // The pipeline returns the object directly, so check data.pipeline.action (not data.pipeline.result.action)
        const isKBResponse =
          data.pipeline?.action === "knowledge_base" &&
          data.pipeline?.kb_articles;
        console.log("🔍 Checking KB response:", {
          isKBResponse,
          action: data.pipeline?.action,
          hasKbArticles: !!data.pipeline?.kb_articles,
          kbArticlesLength: data.pipeline?.kb_articles?.length,
        });

        if (isKBResponse) {
          console.log("✅ KB Response detected, formatting KB articles...");
          kbArticles = data.pipeline.kb_articles;
          formatted = formatKnowledgeBaseResponse(
            data.pipeline.kb_articles,
            data.pipeline.kb_query || trimmed
          );
          console.log("📝 Formatted KB response length:", formatted.length);
        }
        // Check if ticket was created (and no KB found)
        else if (
          (data.pipeline?.result?.action === "create" ||
            data.pipeline?.result?.ticket_created) &&
          !data.pipeline?.prevent_ticket_creation
        ) {
          console.log(
            "✅ Ticket creation detected, formatting ticket response..."
          );
          const ticketId =
            data.pipeline?.result?.ticket_id ||
            data.pipeline?.result?.data?.id ||
            data.pipeline?.result?.glpi_response?.id ||
            "Pending";
          const assignedToName =
            data.pipeline?.result?.assigned_to_name ||
            data.pipeline?.result?.assignedToName ||
            null;

          formatted = `## ✅ Ticket Created Successfully

Your support ticket has been created:

**Ticket ID:** #${ticketId}  
**Status:** New  
${
  assignedToName
    ? `**Assigned To:** ${assignedToName} (automatically assigned based on workload)`
    : "**Assigned To:** Will be assigned shortly"
}

### What Happens Next?
1. You'll receive a confirmation email within 5 minutes
2. ${
            assignedToName
              ? `Support team member **${assignedToName}** has been automatically assigned`
              : "A support team member will be assigned"
          } based on workload
3. You'll get your first update within 2 business hours

### Need Immediate Help?
- 📧 Email: helpdesk@powergrid.com
- 📞 Phone: x5555

We'll keep you updated on the progress of your ticket.`;
        }
        // Check if this is a general query response (from self-service)
        else if (
          data.pipeline?.result?.action === "general" &&
          data.pipeline?.result?.message
        ) {
          // The message from self-service should already be well-formatted
          const message = data.pipeline.result.message;

          // Safety check: if the message contains the prompt text, it's an error
          if (
            message.includes(
              "Please provide a comprehensive, well-formatted"
            ) &&
            message.includes("CRITICAL FORMATTING REQUIREMENTS")
          ) {
            console.error(
              "⚠️ Received prompt text instead of response - this is an error"
            );
            formatted =
              "## ⚠️ Service Temporarily Unavailable\n\nI apologize, but I'm having trouble processing your request right now. Please try again or contact IT helpdesk at **helpdesk@powergrid.com** or call **x5555** for immediate assistance.";
          } else {
            formatted = message;
          }
        } else {
          formatted = formatEnhancedResponse(data.pipeline, trimmed, {
            intent,
            context,
          });
        }
      } catch (error) {
        console.error("Response formatting error:", error);
        // Fallback with proper formatting
        const fallbackResponse =
          data?.response ||
          data?.message ||
          data?.pipeline?.result?.message ||
          "I've processed your request. How can I help you further?";
        formatted = `## 💡 Assistant Response\n\n${fallbackResponse}`;
      }

      // Smart typing delay based on content and intent
      const baseDelay = intent === "create_ticket" ? 1200 : 800;
      const typingDelay = Math.min(baseDelay + formatted.length * 8, 3000);
      await new Promise((r) => setTimeout(r, typingDelay));

      const assistantMessage = {
        id: Date.now(),
        role: "assistant",
        content: formatted,
      };

      // Add KB articles metadata if available
      if (kbArticles && kbArticles.length > 0) {
        assistantMessage.kb_articles = kbArticles;
        assistantMessage.kb_query = trimmed;
      }

      setMessages((m) => [...m, assistantMessage]);
    } catch (err) {
      const errMsg = `## 🔌 System Connection Issue

### 🚨 Temporary Service Interruption
I'm currently unable to reach our support systems. This is usually temporary.

### 🛠️ Immediate Actions:
1. **Check your network connection**
2. **Try refreshing in 2-3 minutes**
3. **For urgent issues, call: 1-800-IT-SUPPORT**

### 📊 Technical Details:
- **Error:** ${err.message}
- **Time:** ${new Date().toLocaleTimeString()}
- **Status:** Monitoring systems

*We're working to restore full functionality. Your patience is appreciated.*`;

      setMessages((m) => [
        ...m,
        {
          id: Date.now(),
          role: "assistant",
          content: errMsg,
        },
      ]);
    } finally {
      setIsLoading(false);
      setAssistantTyping(false);
    }
  };

  const handleKBHelpful = async (articles, query) => {
    try {
      // Record helpful feedback for all shown articles
      for (const article of articles) {
        await fetch(`/api/knowledge-base/articles/${article.id}/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            was_helpful: true,
            query: query,
          }),
        }).catch((err) => console.error("Failed to record KB feedback:", err));
      }

      // Add confirmation message
      const confirmation = {
        id: Date.now(),
        role: "assistant",
        content:
          "## ✅ Great!\n\nI'm glad the articles helped resolve your issue. If you need any further assistance, feel free to ask!",
      };
      setMessages((m) => [...m, confirmation]);
    } catch (error) {
      console.error("Error recording KB feedback:", error);
    }
  };

  const handleKBNotHelpful = async (query) => {
    // Create a ticket automatically when user says KB articles didn't help
    try {
      setIsLoading(true);
      setAssistantTyping(true);

      // Add a user message indicating they need help
      const userMessage = {
        id: Date.now(),
        role: "user",
        content: `I still need help with: ${query}`,
      };
      setMessages((m) => [...m, userMessage]);

      // Call the API to create a ticket
      // Use explicit ticket creation language to ensure it's treated as "create" action
      // The LLM router looks for negative sentiment and technical issues to determine "create" action
      const ticketRequestMessage = `${query} - I need help creating a support ticket for this issue`;

      console.log(
        "🎫 Creating ticket from KB 'Not Helpful' button:",
        ticketRequestMessage
      );

      const res = await fetch("/api/chatreq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: ticketRequestMessage, // Explicit ticket creation request
          user_email: 8,
          skip_kb_search: true, // Skip KB search since user already viewed articles and still needs help
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Failed to create ticket");
      }

      // Format the ticket creation response
      let formatted;

      // Check different possible response structures
      const ticketData =
        data.pipeline?.result?.data ||
        data.pipeline?.result?.glpi_response ||
        data.pipeline?.result?.data?.id
          ? data.pipeline.result.data
          : null;

      if (data.pipeline?.result?.action === "create" && ticketData) {
        const ticket = ticketData;
        const ticketId = ticket.id || ticket.ticket_id || "Pending";
        const assignedToName = data.pipeline?.result?.assignedToName || null;

        formatted = `## ✅ Ticket Created Successfully

Your support ticket has been created:

**Ticket ID:** #${ticketId}  
**Title:** ${query}  
**Status:** New  
**Priority:** ${
          ticket.priority
            ? ["Low", "Medium", "High", "Critical"][ticket.priority - 1] ||
              "Medium"
            : "Medium"
        }${
          assignedToName
            ? `  
**Assigned To:** ${assignedToName} (automatically assigned based on workload)`
            : ""
        }

### What Happens Next?
1. You'll receive a confirmation email within 5 minutes
2. ${
          assignedToName
            ? `Support team member **${assignedToName}** has been automatically assigned`
            : "A support team member will be assigned"
        } based on workload
3. You'll get your first update within 2 business hours

### Need Immediate Help?
- 📧 Email: helpdesk@powergrid.com
- 📞 Phone: x5555

We'll keep you updated on the progress of your ticket.`;
      } else if (data.pipeline?.action === "create") {
        // Alternative structure where action is at pipeline level
        formatted = `## ✅ Ticket Created Successfully

Your support ticket has been created for: "${query}"

### What Happens Next?
1. You'll receive a confirmation email within 5 minutes
2. A support team member has been automatically assigned based on workload
3. You'll get your first update within 2 business hours

### Need Immediate Help?
- 📧 Email: helpdesk@powergrid.com
- 📞 Phone: x5555`;
      } else {
        // Fallback if ticket structure is different
        formatted = `## ✅ Ticket Request Submitted

Your request for help with "${query}" has been submitted. Our support team will review it and create a ticket for you.

### Next Steps
- You'll receive confirmation shortly
- A support team member will contact you within 2 business hours

### Need Immediate Help?
- 📧 Email: helpdesk@powergrid.com
- 📞 Phone: x5555`;
      }

      // Add assistant response
      const assistantMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: formatted,
      };

      setMessages((m) => [...m, assistantMessage]);
    } catch (err) {
      console.error("Error creating ticket:", err);
      const errorMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: `## ⚠️ Error Creating Ticket

I encountered an issue while creating your ticket. Please try again or contact support directly:

- 📧 Email: helpdesk@powergrid.com
- 📞 Phone: x5555

Error: ${err.message || "Unknown error"}`,
      };
      setMessages((m) => [...m, errorMessage]);
    } finally {
      setIsLoading(false);
      setAssistantTyping(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div
      className={`relative w-full h-full flex overflow-hidden transition-colors duration-300 ${
        isDark
          ? "bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900"
          : "bg-gradient-to-br from-slate-50 via-white to-blue-50/30"
      }`}
      style={{ height: "100%" }}
    >
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: sidebarOpen ? 320 : 0,
        }}
        className={`${sidebarOpen ? "border-r" : ""} ${
          isDark ? "border-gray-700 bg-gray-900" : "border-gray-200 bg-gray-50"
        } flex flex-col overflow-hidden`}
        style={{ minWidth: 0 }}
      >
        {sidebarOpen && (
          <div className="flex flex-col h-full">
            {/* New Chat Button */}
            <div className="p-4 border-b border-gray-700/50">
              <motion.button
                onClick={handleNewChat}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                  isDark
                    ? "bg-gray-800 hover:bg-gray-700 text-white"
                    : "bg-white hover:bg-gray-100 text-gray-800 border border-gray-200"
                } shadow-sm`}
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                <span className="font-medium">New chat</span>
              </motion.button>
            </div>

            {/* Chat Sessions List */}
            <div className="flex-1 overflow-y-auto">
              <div className="p-2">
                <div
                  className={`text-xs font-semibold uppercase tracking-wider px-3 py-2 mb-2 ${
                    isDark ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  Recent chats
                </div>
                <div className="space-y-1">
                  {chatSessions.map((session) => (
                    <motion.div
                      key={session.id}
                      whileHover={{ scale: 1.01 }}
                      className={`group relative flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                        currentChatId === session.id
                          ? isDark
                            ? "bg-gray-800 text-white"
                            : "bg-blue-50 text-blue-900 border border-blue-200"
                          : isDark
                          ? "hover:bg-gray-800/50 text-gray-300"
                          : "hover:bg-gray-100 text-gray-700"
                      }`}
                      onClick={() => handleSelectChat(session.id)}
                    >
                      <svg
                        className="w-4 h-4 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                      <span className="flex-1 text-sm truncate">
                        {session.title}
                      </span>
                      <motion.button
                        onClick={(e) => handleDeleteChat(session.id, e)}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        className={`opacity-0 group-hover:opacity-100 p-1 rounded transition-opacity ${
                          isDark
                            ? "hover:bg-gray-700 text-gray-400"
                            : "hover:bg-gray-200 text-gray-500"
                        }`}
                        aria-label="Delete chat"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </motion.button>
                    </motion.div>
                  ))}
                  {chatSessions.length === 0 && (
                    <div
                      className={`text-sm text-center py-8 px-4 ${
                        isDark ? "text-gray-500" : "text-gray-400"
                      }`}
                    >
                      No chat history yet. Start a new conversation!
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <motion.header
          initial="hidden"
          animate="show"
          variants={fadeUp}
          className={`w-full px-4 md:px-6 lg:px-8 py-4 border-b ${
            isDark
              ? "border-gray-700/60 bg-gray-800/80"
              : "border-gray-200/60 bg-white/80"
          } backdrop-blur-xl flex items-center justify-between shadow-sm z-30`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`text-lg font-bold ${
                isDark ? "text-white" : "text-gray-900"
              }`}
            >
              Chat
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Sidebar Toggle */}
            <motion.button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`p-2 rounded-xl transition-colors ${
                isDark
                  ? "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  : "bg-gray-200 hover:bg-gray-300 text-gray-700"
              }`}
              aria-label="Toggle sidebar"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </motion.button>
            <div
              className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full ${
                isDark
                  ? "bg-green-900/30 border border-green-700"
                  : "bg-green-50 border border-green-200"
              }`}
            >
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <div
                className={`text-xs font-medium ${
                  isDark ? "text-green-400" : "text-green-700"
                }`}
              >
                Online
              </div>
            </div>
            {messages.length > 0 && (
              <motion.button
                onClick={handleClearHistory}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`p-2 rounded-xl transition-colors relative ${
                  showClearConfirm
                    ? isDark
                      ? "bg-red-700 hover:bg-red-600 text-white"
                      : "bg-red-500 hover:bg-red-600 text-white"
                    : isDark
                    ? "bg-gray-700 hover:bg-gray-600 text-gray-300"
                    : "bg-gray-200 hover:bg-gray-300 text-gray-700"
                }`}
                aria-label="Clear chat history"
                title={
                  showClearConfirm
                    ? "Click again to confirm"
                    : "Clear chat history"
                }
              >
                {showClearConfirm ? (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                )}
              </motion.button>
            )}
            <motion.button
              onClick={toggleTheme}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className={`p-2 rounded-xl transition-colors ${
                isDark
                  ? "bg-gray-700 hover:bg-gray-600 text-yellow-400"
                  : "bg-gray-200 hover:bg-gray-300 text-gray-700"
              }`}
              aria-label="Toggle theme"
            >
              {isDark ? (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                </svg>
              )}
            </motion.button>
          </div>
        </motion.header>

        {/* Chat Area with Fixed Input */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Messages Container */}
          <main
            className="flex-1 overflow-y-auto px-4 md:px-6 py-6"
            aria-live="polite"
          >
            <div className="w-full space-y-6">
              {/* Empty State */}
              {messages.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7 }}
                  className="text-center mt-8 md:mt-16"
                >
                  <h1
                    className={`text-4xl md:text-5xl font-black mb-4 ${
                      isDark
                        ? "text-white"
                        : "bg-gradient-to-r from-gray-900 via-blue-700 to-purple-600 bg-clip-text text-transparent"
                    }`}
                  >
                    Chat
                  </h1>
                  <p
                    className={`text-lg max-w-xl mx-auto mb-8 leading-relaxed ${
                      isDark ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    Start a conversation.
                  </p>
                </motion.div>
              )}

              {/* Messages */}
              <div className="space-y-4 pb-4">
                <AnimatePresence initial={false}>
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                        transition={{
                          duration: 0.4,
                          ease: [0.25, 0.46, 0.45, 0.94],
                        }}
                        className={`flex items-start gap-3 w-full ${
                          isUser ? "justify-end" : "justify-start"
                        }`}
                      >
                        {/* Assistant Avatar - Left Side */}
                        {!isUser && (
                          <div
                            className={`flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-2xl border shadow-sm text-lg ${
                              isDark
                                ? "bg-gradient-to-br from-blue-800 to-blue-900 border-blue-700"
                                : "bg-gradient-to-br from-blue-100 to-blue-200 border-blue-200"
                            }`}
                          ></div>
                        )}

                        {/* Message Bubble */}
                        <motion.div
                          whileHover={{ scale: 1.01 }}
                          className={`relative break-words px-6 py-4 rounded-3xl shadow-lg ${
                            isUser
                              ? "max-w-[85%] md:max-w-[70%] bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-br-xl"
                              : isDark
                              ? "max-w-[85%] md:max-w-[70%] bg-gray-800 border border-gray-700 text-white rounded-bl-xl shadow-sm"
                              : "max-w-[85%] md:max-w-[70%] bg-white border border-gray-200/80 text-gray-800 rounded-bl-xl shadow-sm"
                          }`}
                        >
                          <div className="prose prose-sm max-w-none">
                            <MarkdownRenderer isDark={isDark} isUser={isUser}>
                              {msg.content}
                            </MarkdownRenderer>
                          </div>

                          {/* KB Article Action Buttons */}
                          {!isUser &&
                            msg.kb_articles &&
                            msg.kb_articles.length > 0 && (
                              <div className="mt-4 space-y-2 pt-4 border-t border-gray-300/20">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    onClick={() =>
                                      handleKBHelpful(
                                        msg.kb_articles,
                                        msg.kb_query
                                      )
                                    }
                                    className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-sm font-medium transition-colors"
                                  >
                                    ✅ Yes, this helped
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleKBNotHelpful(msg.kb_query)
                                    }
                                    className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors"
                                  >
                                    ❌ No, I still need help
                                  </button>
                                </div>
                              </div>
                            )}

                          <div
                            className={`text-xs mt-3 flex items-center gap-2 ${
                              isUser
                                ? "text-blue-100"
                                : isDark
                                ? "text-gray-400"
                                : "text-gray-400"
                            }`}
                          >
                            <span>{isUser ? "You" : "AI Assistant"}</span>
                            <span>•</span>
                            <span>
                              {new Date().toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>

                          {/* Tail for message bubble */}
                          <div
                            className={`absolute bottom-0 ${
                              isUser ? "-right-1" : "-left-1"
                            } w-4 h-4 ${
                              isUser
                                ? "bg-blue-600"
                                : isDark
                                ? "bg-gray-800 border-l border-b border-gray-700"
                                : "bg-white border-l border-b border-gray-200/80"
                            } rounded-br-lg transform rotate-45`}
                          />
                        </motion.div>

                        {/* User Avatar - Right Side */}
                        {isUser && (
                          <div
                            className={`flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-2xl border shadow-sm text-white ${
                              isDark
                                ? "bg-gradient-to-br from-gray-700 to-gray-800 border-gray-600"
                                : "bg-gradient-to-br from-gray-800 to-gray-900 border-gray-700"
                            }`}
                          ></div>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Typing Indicator */}
                {assistantTyping && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex items-start gap-3 justify-start"
                  >
                    <div
                      className={`hidden sm:flex items-center justify-center w-10 h-10 rounded-2xl border shadow-sm text-lg ${
                        isDark
                          ? "bg-gradient-to-br from-blue-800 to-blue-900 border-blue-700"
                          : "bg-gradient-to-br from-blue-100 to-blue-200 border-blue-200"
                      }`}
                    ></div>

                    <motion.div
                      initial={{ scale: 0.9 }}
                      animate={{ scale: 1 }}
                      className={`${
                        isDark
                          ? "bg-gray-800 border-gray-700"
                          : "bg-white border-gray-200/80"
                      } border px-6 py-4 rounded-3xl rounded-bl-xl shadow-sm`}
                    >
                      <div
                        className={`flex items-center gap-2 ${
                          isDark ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isDark ? "bg-gray-500" : "bg-gray-400"
                          }`}
                        />
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isDark ? "bg-gray-500" : "bg-gray-400"
                          }`}
                        />
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isDark ? "bg-gray-500" : "bg-gray-400"
                          }`}
                        />
                        <span
                          className={`text-sm font-medium ml-2 ${
                            isDark ? "text-gray-400" : "text-gray-500"
                          }`}
                        >
                          Typing...
                        </span>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </div>

              <div ref={messagesEndRef} />
            </div>
          </main>

          {/* Fixed Input Bar */}
          <div
            className={`sticky bottom-0 left-0 right-0 backdrop-blur-xl border-t z-40 shadow-lg ${
              isDark
                ? "bg-gray-900/95 border-gray-700/60"
                : "bg-white/95 border-gray-200/60"
            }`}
          >
            <div className="max-w-4xl mx-auto px-4 md:px-6 py-4">
              <motion.div
                layout
                className={`flex items-end gap-3 backdrop-blur-sm border rounded-2xl p-3 shadow-lg ${
                  isDark
                    ? "bg-gray-800/80 border-gray-700/50"
                    : "bg-white/80 border-gray-300/50"
                }`}
              >
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message and press Enter to send"
                  rows={1}
                  className={`flex-1 min-h-[50px] max-h-[150px] resize-none px-4 py-3 bg-transparent border-0 focus:outline-none focus:ring-0 text-base leading-relaxed ${
                    isDark
                      ? "text-gray-100 placeholder-gray-500"
                      : "text-gray-900 placeholder-gray-500"
                  }`}
                />

                <div className="flex items-center gap-2 flex-shrink-0">
                  <motion.button
                    onClick={() => setInput("")}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`hidden sm:inline-flex px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                      isDark
                        ? "text-gray-300 hover:text-gray-100 hover:bg-gray-700"
                        : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"
                    }`}
                  >
                    Clear
                  </motion.button>

                  <motion.button
                    onClick={handleSend}
                    whileHover={{
                      scale: 1.05,
                      boxShadow: "0 10px 25px -5px rgba(59, 130, 246, 0.4)",
                    }}
                    whileTap={{ scale: 0.95 }}
                    disabled={!input.trim() || isLoading}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-3 rounded-xl shadow-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 relative overflow-hidden"
                    aria-label="Send message"
                  >
                    <div className="relative z-10">
                      {isLoading ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{
                            duration: 1,
                            repeat: Infinity,
                            ease: "linear",
                          }}
                          className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                        />
                      ) : (
                        <motion.span
                          initial={{ scale: 0.8 }}
                          animate={{ scale: 1 }}
                          className="text-lg font-semibold"
                        >
                          ↗
                        </motion.span>
                      )}
                    </div>

                    <motion.div
                      initial={{ x: -20, opacity: 0 }}
                      whileHover={{ x: 0, opacity: 1 }}
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12"
                    />
                  </motion.button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
