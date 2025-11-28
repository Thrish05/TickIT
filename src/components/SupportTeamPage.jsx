"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Users,
  Mail,
  User,
  Calendar,
  Ticket,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import NotificationBell from "./NotificationBell";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export default function SupportTeamPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [groupInfo, setGroupInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const currentUser = getUser();
    setUser(currentUser);
  }, []);

  useEffect(() => {
    if (!mounted || !user) return;

    async function loadTeamData() {
      if (!user.group_id) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        // Fetch group information
        const { data: groupData, error: groupError } = await supabase
          .from("groups")
          .select("*")
          .eq("group_id", user.group_id)
          .maybeSingle();

        if (groupError) {
          console.error("Error fetching group:", groupError);
        } else {
          setGroupInfo(groupData);
        }

        // Fetch all users with the same group_id
        const { data: usersData, error: usersError } = await supabase
          .from("users")
          .select(
            "user_id, username, email, full_name, role, glpi_id, created_at, is_available, is_team_head"
          )
          .eq("group_id", user.group_id)
          .order("is_team_head", { ascending: false })
          .order("full_name", { ascending: true });

        if (usersError) {
          console.error("Error fetching team members:", usersError);
          setTeamMembers([]);
        } else {
          setTeamMembers(usersData || []);
        }
      } catch (error) {
        console.error("Error loading team data:", error);
      } finally {
        setLoading(false);
      }
    }

    loadTeamData();
  }, [mounted, user]);

  const filteredTeamMembers = useMemo(() => {
    if (!searchTerm.trim()) return teamMembers;
    
    const searchLower = searchTerm.toLowerCase();
    return teamMembers.filter(
      (member) =>
        member.full_name?.toLowerCase().includes(searchLower) ||
        member.email?.toLowerCase().includes(searchLower) ||
        member.username?.toLowerCase().includes(searchLower)
    );
  }, [teamMembers, searchTerm]);

  const getCurrentPageTitle = () => {
    if (pathname === "/support/team" || pathname?.includes("/team")) {
      return "Team";
    }
    return "Team";
  };

  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "N/A";
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent"></div>
          <p className="mt-4 text-muted-foreground font-medium">Loading team...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
          <div className="bg-card text-foreground border-b border-border shrink-0">
            <div className="flex items-center justify-between px-4 py-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="text-lg font-semibold text-black uppercase tracking-wider">
                  {getCurrentPageTitle()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {user?.user_id && <NotificationBell userId={user.user_id} />}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              {/* Header Section */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h1 className="text-2xl font-bold text-foreground mb-1">
                      {groupInfo?.name || "Team"} Members
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      {teamMembers.length} {teamMembers.length === 1 ? "member" : "members"} in your team
                    </p>
                  </div>
                </div>

                {/* Search Bar */}
                <Card className="mb-6">
                  <CardContent className="pt-6">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Search team members..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Team Members Grid */}
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredTeamMembers.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Users className="w-12 h-12 text-muted-foreground mb-3" />
                    <p className="text-sm font-medium text-foreground mb-1">
                      {searchTerm ? "No team members found" : "No team members"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {searchTerm
                        ? "Try adjusting your search"
                        : "Team members will appear here"}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTeamMembers.map((member, index) => (
                    <motion.div
                      key={member.user_id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card className="hover:shadow-md transition-shadow h-full">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src="" alt={member.full_name || member.email} />
                                <AvatarFallback className="bg-primary text-primary-foreground">
                                  {getInitials(member.full_name || member.email)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <CardTitle className="text-base mb-1 truncate">
                                  {member.full_name || member.email || "Unknown"}
                                </CardTitle>
                                {member.full_name && (
                                  <p className="text-xs text-muted-foreground truncate">
                                    {member.email}
                                  </p>
                                )}
                              </div>
                            </div>
                            {member.is_team_head && (
                              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                                <User className="w-3 h-3 mr-1" />
                                Head
                              </Badge>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Mail className="w-3.5 h-3.5" />
                            <span className="truncate">{member.email}</span>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Joined: {formatDate(member.created_at)}</span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-border">
                            <div className="flex items-center gap-2">
                              {member.is_available !== false ? (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  Available
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-muted text-muted-foreground">
                                  <Clock className="w-3 h-3 mr-1" />
                                  Unavailable
                                </Badge>
                              )}
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {member.role === "admin" ? "Admin" : "Support"}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
  );
}




