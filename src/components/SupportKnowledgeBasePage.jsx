"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  Search,
  Tag,
  X,
  RefreshCw,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { getUser } from "@/lib/auth";
import NotificationBell from "./NotificationBell";
import { SupportSidebar } from "./SupportSidebar";
import { SidebarProvider, SidebarInset } from "./ui/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Badge } from "./ui/badge";

export default function SupportKnowledgeBasePage() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [viewingArticle, setViewingArticle] = useState(null);
  const [mounted, setMounted] = useState(false);

  const categories = [
    "General",
    "Network",
    "Software",
    "Hardware",
    "Account",
    "Security",
  ];

  useEffect(() => {
    setMounted(true);
    const currentUser = getUser();
    setUser(currentUser);
  }, []);

  useEffect(() => {
    if (mounted) {
      fetchArticles();
    }
  }, [mounted, selectedCategory]);

  const fetchArticles = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append("status", "published"); // Only show published articles
      if (selectedCategory !== "all")
        params.append("category", selectedCategory);

      const response = await fetch(`/api/knowledge-base/articles?${params}`);
      const result = await response.json();

      if (result.success) {
        setArticles(result.articles || []);
      }
    } catch (error) {
      console.error("Error fetching articles:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleView = (article) => {
    setViewingArticle(article);
  };

  const filteredArticles = articles.filter((article) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      article.title?.toLowerCase().includes(query) ||
      article.content?.toLowerCase().includes(query) ||
      article.summary?.toLowerCase().includes(query) ||
      article.tags?.some((tag) => tag.toLowerCase().includes(query))
    );
  });

  const getCurrentPageTitle = () => "Knowledge Base";

  return (
    <SidebarProvider>
      <SupportSidebar />
      <SidebarInset>
        <div className="h-screen bg-background flex flex-col">
          <div className="bg-card text-foreground border-b border-border shrink-0">
            <div className="flex items-center justify-between px-4 py-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="text-lg font-semibold text-black uppercase tracking-wider">
                  {getCurrentPageTitle()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchArticles}
                  disabled={loading}
                  className="text-xs"
                >
                  <RefreshCw
                    className={`w-3 h-3 mr-2 ${loading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
                {user?.user_id && <NotificationBell userId={user.user_id} />}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Filters */}
              <Card>
                <CardContent className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        type="text"
                        placeholder="Search articles..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <BookOpen className="w-4 h-4" />
                      <span>{filteredArticles.length} article(s)</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Articles Grid */}
              {loading ? (
                <Card>
                  <CardContent className="flex justify-center items-center py-12">
                    <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
                  </CardContent>
                </Card>
              ) : filteredArticles.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <BookOpen className="w-16 h-16 text-muted-foreground mb-4" />
                    <p className="text-lg font-medium text-foreground mb-1">
                      No articles found
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Try adjusting your search or filters
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredArticles.map((article) => (
                    <Card
                      key={article.id}
                      className="cursor-pointer hover:shadow-md transition-all"
                      onClick={() => handleView(article)}
                    >
                      <CardHeader>
                        <CardTitle className="line-clamp-2">{article.title}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {article.summary && (
                          <p className="text-sm text-muted-foreground mb-4 line-clamp-3">
                            {article.summary}
                          </p>
                        )}
                        <div className="flex items-center gap-3 flex-wrap">
                          <Badge variant="secondary">
                            {article.category || "General"}
                          </Badge>
                          {article.tags && article.tags.length > 0 && (
                            <div className="flex items-center gap-1">
                              <Tag className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">
                                {article.tags.slice(0, 2).join(", ")}
                                {article.tags.length > 2 &&
                                  ` +${article.tags.length - 2}`}
                              </span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* View Article Modal */}
              {viewingArticle && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-card border border-border rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                  >
                    <div className="p-6 border-b border-border bg-card flex items-center justify-between shrink-0">
                      <h2 className="text-2xl font-bold text-foreground">
                        Article Details
                      </h2>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewingArticle(null)}
                      >
                        <X className="w-5 h-5" />
                      </Button>
                    </div>
                    <div className="p-6 bg-background overflow-y-auto flex-1">
                      <div className="space-y-4">
                        <h1 className="text-2xl font-bold text-foreground mb-4">
                          {viewingArticle.title}
                        </h1>
                        {viewingArticle.summary && (
                          <div className="bg-muted border-l-4 border-primary p-4 mb-4 rounded-r-lg">
                            <p className="text-sm font-medium text-foreground mb-1">
                              Summary
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {viewingArticle.summary}
                            </p>
                          </div>
                        )}
                        <div className="flex gap-4 mb-4 text-sm">
                          <Badge variant="outline">
                            Category: {viewingArticle.category || "General"}
                          </Badge>
                        </div>
                        {viewingArticle.tags && viewingArticle.tags.length > 0 && (
                          <div className="flex flex-wrap gap-2 mb-4">
                            {viewingArticle.tags.map((tag) => (
                              <Badge key={tag} variant="secondary">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="border-t border-border pt-6">
                          <div className="space-y-6">
                            <ReactMarkdown
                              components={{
                                h1: ({ node, ...props }) => (
                                  <h1
                                    className="text-2xl font-bold text-foreground mt-8 mb-4 first:mt-0 border-b-2 border-border pb-3"
                                    {...props}
                                  />
                                ),
                                h2: ({ node, ...props }) => (
                                  <h2
                                    className="text-xl font-bold text-foreground mt-6 mb-3 first:mt-0 border-b border-border pb-2"
                                    {...props}
                                  />
                                ),
                                h3: ({ node, ...props }) => (
                                  <h3
                                    className="text-lg font-bold text-foreground mt-5 mb-2.5 first:mt-0"
                                    {...props}
                                  />
                                ),
                                p: ({ node, ...props }) => (
                                  <p
                                    className="text-foreground leading-relaxed mb-4"
                                    {...props}
                                  />
                                ),
                                ul: ({ node, ...props }) => (
                                  <ul
                                    className="list-disc ml-6 mb-4 space-y-2 text-foreground"
                                    {...props}
                                  />
                                ),
                                ol: ({ node, ...props }) => (
                                  <ol
                                    className="list-decimal ml-6 mb-4 space-y-2 text-foreground"
                                    {...props}
                                  />
                                ),
                                li: ({ node, ...props }) => (
                                  <li
                                    className="text-foreground leading-relaxed"
                                    {...props}
                                  />
                                ),
                                strong: ({ node, ...props }) => (
                                  <strong
                                    className="text-foreground font-bold"
                                    {...props}
                                  />
                                ),
                                em: ({ node, ...props }) => (
                                  <em className="text-foreground italic" {...props} />
                                ),
                                code: ({ node, inline, ...props }) =>
                                  inline ? (
                                    <code
                                      className="text-foreground bg-muted px-2 py-1 rounded text-sm font-mono border border-border"
                                      {...props}
                                    />
                                  ) : (
                                    <code
                                      className="block text-foreground bg-muted px-4 py-3 rounded-lg text-sm font-mono my-4 border border-border overflow-x-auto"
                                      {...props}
                                    />
                                  ),
                                pre: ({ node, ...props }) => (
                                  <pre
                                    className="bg-muted border border-border rounded-lg p-4 my-4 overflow-x-auto text-sm font-mono"
                                    {...props}
                                  />
                                ),
                                blockquote: ({ node, ...props }) => (
                                  <blockquote
                                    className="border-l-4 border-primary pl-4 italic text-muted-foreground my-4 bg-muted py-3 rounded-r-lg"
                                    {...props}
                                  />
                                ),
                                a: ({ node, ...props }) => (
                                  <a
                                    className="text-primary hover:text-primary/80 underline underline-offset-2 font-medium transition-colors"
                                    {...props}
                                  />
                                ),
                              }}
                            >
                              {viewingArticle.content}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="p-6 border-t border-border flex justify-end gap-3 bg-card shrink-0">
                      <Button
                        variant="outline"
                        onClick={() => setViewingArticle(null)}
                      >
                        Close
                      </Button>
                    </div>
                  </motion.div>
                </div>
              )}
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}





