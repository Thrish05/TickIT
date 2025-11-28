"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import ReactMarkdown from "react-markdown";
import {
  Tag,
  ArrowLeft,
  FileText,
  Calendar,
  Eye,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function KnowledgeBaseArticlePage() {
  const router = useRouter();
  const params = useParams();
  const articleId = params?.id;
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!articleId) {
      setLoading(false);
      return;
    }

    const fetchArticle = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from("knowledge_base_articles")
          .select("*")
          .eq("id", articleId)
          .single();

        if (error) {
          console.error("Error fetching article:", error);
          setArticle(null);
        } else {
          setArticle(data);
        }
      } catch (error) {
        console.error("Error fetching article:", error);
        setArticle(null);
      } finally {
        setLoading(false);
      }
    };

    fetchArticle();
  }, [articleId]);

  const handleBack = () => {
    router.push("/dashboard/knowledge-base");
  };

  if (loading) {
    return (
      <SidebarProvider
        style={{
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        }}
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <p className="mt-2 text-gray-500">Loading article...</p>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  if (!article) {
    return (
      <SidebarProvider
        style={{
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        }}
      >
        <AppSidebar variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <p className="text-gray-500">Article not found</p>
              <button
                onClick={handleBack}
                className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Go Back
              </button>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider
      style={{
        "--sidebar-width": "calc(var(--spacing) * 72)",
        "--header-height": "calc(var(--spacing) * 12)",
      }}
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader />
        <div className="flex flex-1 flex-col overflow-hidden bg-background">
          {/* Header */}
          <div className="bg-card border-b px-6 py-6 flex-shrink-0">
            <div className="flex items-start gap-4">
              <button
                onClick={handleBack}
                className="p-2 hover:bg-muted rounded-lg transition-colors mt-1 flex-shrink-0"
                title="Back to Knowledge Base"
              >
                <ArrowLeft className="w-5 h-5 text-foreground" />
              </button>
              <div className="flex-1 min-w-0">
                <h1 className="text-3xl font-bold text-foreground mb-4 leading-tight">
                  {article.title}
                </h1>
                <div className="flex items-center gap-2 flex-wrap mb-4">
                  <span className="px-3 py-1.5 text-xs font-semibold bg-primary/10 text-primary rounded-full border border-primary/20">
                    {article.category}
                  </span>
                  <span
                    className={`px-3 py-1.5 text-xs font-semibold rounded-full border ${
                      article.status === "published"
                        ? "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800"
                        : article.status === "draft"
                        ? "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800"
                        : "bg-muted text-muted-foreground border-border"
                    }`}
                  >
                    {article.status}
                  </span>
                </div>
                {article.summary && (
                  <div className="bg-muted/50 rounded-lg p-4 border border-border/50">
                    <p className="text-foreground text-base leading-7 font-medium">
                      {article.summary}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto bg-muted/30 p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              {/* Main Content Card */}
              <div className="bg-card rounded-lg border border-border shadow-sm">
                <div className="p-6">
                  <div className="max-w-none">
                    {(() => {
                      // Check if content contains structured patterns and format it
                      const content = article.content || "";
                      const hasStructuredContent =
                        content.includes("ISSUE DESCRIPTION:") ||
                        content.includes("SYMPTOMS:") ||
                        content.includes("IMPACT:") ||
                        content.includes("TROUBLESHOOTING ATTEMPTED:") ||
                        content.includes("SYSTEM DETAILS:") ||
                        content.includes("REQUESTED ACTION:");

                      if (hasStructuredContent) {
                        // Parse structured content
                        const sections = [];
                        const patterns = [
                          /ISSUE DESCRIPTION:\s*(.+?)(?=SYMPTOMS:|IMPACT:|TROUBLESHOOTING ATTEMPTED:|SYSTEM DETAILS:|REQUESTED ACTION:|$)/is,
                          /SYMPTOMS:\s*(.+?)(?=IMPACT:|TROUBLESHOOTING ATTEMPTED:|SYSTEM DETAILS:|REQUESTED ACTION:|$)/is,
                          /IMPACT:\s*(.+?)(?=TROUBLESHOOTING ATTEMPTED:|SYSTEM DETAILS:|REQUESTED ACTION:|$)/is,
                          /TROUBLESHOOTING ATTEMPTED:\s*(.+?)(?=SYSTEM DETAILS:|REQUESTED ACTION:|$)/is,
                          /SYSTEM DETAILS:\s*(.+?)(?=REQUESTED ACTION:|$)/is,
                          /REQUESTED ACTION:\s*(.+?)$/is,
                        ];

                        const labels = [
                          "Issue Description",
                          "Symptoms",
                          "Impact",
                          "Troubleshooting Attempted",
                          "System Details",
                          "Requested Action",
                        ];

                        patterns.forEach((pattern, index) => {
                          const match = content.match(pattern);
                          if (match && match[1]) {
                            sections.push({
                              label: labels[index],
                              content: match[1].trim(),
                            });
                          }
                        });

                        if (sections.length > 0) {
                          return (
                            <div className="space-y-4">
                              {sections.map((section, idx) => (
                                <div
                                  key={idx}
                                  className="bg-muted/50 rounded-lg p-5 border border-border"
                                >
                                  <h4 className="font-semibold text-foreground text-base mb-3 flex items-center gap-2">
                                    <span className="w-1 h-4 bg-primary rounded"></span>
                                    {section.label}
                                  </h4>
                                  <div className="text-foreground text-base leading-7">
                                    {section.content
                                      .split(/\n/)
                                      .map((line, lineIdx) => {
                                        const trimmed = line.trim();
                                        if (!trimmed) return null;
                                        if (trimmed.startsWith("-")) {
                                          return (
                                            <div
                                              key={lineIdx}
                                              className="ml-6 mb-2 flex items-start gap-2"
                                            >
                                              <span className="text-primary mt-2">
                                                •
                                              </span>
                                              <span className="flex-1">
                                                {trimmed.substring(1).trim()}
                                              </span>
                                            </div>
                                          );
                                        }
                                        return (
                                          <p
                                            key={lineIdx}
                                            className="mb-3 last:mb-0"
                                          >
                                            {trimmed}
                                          </p>
                                        );
                                      })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        }
                      }

                      // Default markdown rendering
                      return (
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => (
                              <p className="text-foreground mb-4 text-base leading-7 font-normal">
                                {children}
                              </p>
                            ),
                            strong: ({ children }) => (
                              <strong className="text-foreground font-bold text-base">
                                {children}
                              </strong>
                            ),
                            h1: ({ children }) => (
                              <h1 className="text-foreground font-bold text-2xl mb-4 mt-6 first:mt-0 border-b border-border pb-3 flex items-center gap-2">
                                <FileText className="w-5 h-5 text-primary" />
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="text-foreground font-semibold text-xl mb-3 mt-6 first:mt-0 border-b border-border/50 pb-2 flex items-center gap-2">
                                <span className="w-1 h-5 bg-primary rounded"></span>
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-foreground font-semibold text-lg mb-3 mt-5 first:mt-0 flex items-center gap-2">
                                <span className="w-1 h-4 bg-primary/60 rounded"></span>
                                {children}
                              </h3>
                            ),
                            h4: ({ children }) => (
                              <h4 className="text-foreground font-semibold text-base mb-2 mt-4 first:mt-0">
                                {children}
                              </h4>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc list-outside text-foreground space-y-2 ml-6 mb-4">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal list-outside text-foreground space-y-2 ml-6 mb-4">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => (
                              <li className="text-foreground text-base leading-7 pl-2">
                                {children}
                              </li>
                            ),
                            hr: () => <hr className="border-border my-6" />,
                            code: ({ children, className }) => {
                              const isInline = !className;
                              return isInline ? (
                                <code className="bg-muted text-foreground px-1.5 py-0.5 rounded text-sm font-mono border border-border">
                                  {children}
                                </code>
                              ) : (
                                <code className="block bg-muted text-foreground p-4 rounded-lg text-sm font-mono overflow-x-auto mb-4 border border-border">
                                  {children}
                                </code>
                              );
                            },
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-4 border-primary pl-4 py-3 my-4 bg-primary/5 rounded-r-lg italic text-foreground">
                                {children}
                              </blockquote>
                            ),
                          }}
                        >
                          {article.content}
                        </ReactMarkdown>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Metadata Section */}
              <div className="bg-card rounded-lg border border-border shadow-sm p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {article.created_at && (
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Calendar className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Created</p>
                        <p className="text-sm font-medium text-foreground">
                          {new Date(article.created_at).toLocaleDateString(
                            "en-US",
                            {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            }
                          )}
                        </p>
                      </div>
                    </div>
                  )}
                  {article.updated_at &&
                    article.updated_at !== article.created_at && (
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <Calendar className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            Last Updated
                          </p>
                          <p className="text-sm font-medium text-foreground">
                            {new Date(article.updated_at).toLocaleDateString(
                              "en-US",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                              }
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  {article.view_count !== undefined && (
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Eye className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Views</p>
                        <p className="text-sm font-medium text-foreground">
                          {article.view_count || 0}
                        </p>
                      </div>
                    </div>
                  )}
                  {article.helpful_count !== undefined && (
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Helpful</p>
                        <p className="text-sm font-medium text-foreground">
                          {article.helpful_count || 0}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              {article.tags && article.tags.length > 0 && (
                <div className="bg-card rounded-lg border border-border shadow-sm p-6">
                  <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                    <Tag className="w-4 h-4 text-primary" />
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {article.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium hover:bg-primary/20 transition-colors"
                      >
                        <Tag className="w-3 h-3" />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
