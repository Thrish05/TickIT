"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import Head from "next/head";
import ReactMarkdown from "react-markdown";
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff,
  Tag,
  BookOpen,
  TrendingUp,
  ArrowLeft,
  LayoutDashboard,
  Tags,
  Users,
  ChartNoAxesCombined,
  Settings,
  BookCopy
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { getUser } from "@/lib/auth";
import NotificationBell from "@/components/NotificationBell";

export default function KnowledgeBaseAdminPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    summary: "",
    category: "General",
    tags: [],
    status: "draft",
  });
  const [tagInput, setTagInput] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { articleId, title }
  const [viewingArticle, setViewingArticle] = useState(null); // Article being viewed
  const user = getUser();

  // Helper function to check if user is admin or super admin (including team admins)
  // Use useMemo to ensure it's reactive to user changes
  const canEditArticles = useMemo(() => {
    if (!user) {
      console.log('[KB Admin] No user found');
      return false;
    }
    const role = user.role?.toLowerCase().replace(/\s+/g, '_') || '';
    const userId = user.user_id?.toLowerCase() || '';
    
    // Check if role is admin or super_admin
    const isRoleAdmin = role === 'admin' || role === 'super_admin' || role === 'super admin';
    
    // Also check if user_id starts with "admin_" (for team admins like admin_software)
    const isUserIdAdmin = userId.startsWith('admin_');
    
    const result = isRoleAdmin || isUserIdAdmin;
    console.log('[KB Admin] Permission check:', {
      user,
      role,
      userId,
      isRoleAdmin,
      isUserIdAdmin,
      canEditArticles: result
    });
    
    return result;
  }, [user]);

  // Debug: Log when user or canEditArticles changes
  useEffect(() => {
    console.log('[KB Admin] User or permission changed:', { user, canEditArticles });
  }, [user, canEditArticles]);

  const categories = ["General", "Network", "Software", "Hardware", "Account", "Security"];

  // Sidebar button component
  const SidebarButton = ({ tab, icon, label, isActive, onClick }) => (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick || (() => {
        router.push(`/admin${tab !== "dashboard" ? "" : ""}`);
        if (tab === "dashboard") router.push("/admin");
        setSidebarOpen(false);
      })}
      className={`w-full text-left flex items-center px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium rounded-lg sm:rounded-xl transition-all duration-300 cursor-pointer ${
        isActive
          ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25"
          : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
      }`}
    >
      <span className="mr-2 sm:mr-3 text-base sm:text-lg">{icon}</span>
      {label}
    </motion.button>
  );

  const handleLogout = async () => {
    try {
      await supabase?.auth?.signOut();
    } catch (error) {
      console.error("Logout error", error);
    } finally {
      if (typeof window !== "undefined") {
        localStorage.clear();
      }
      router.push("/login");
    }
  };

  useEffect(() => {
    fetchArticles();
  }, [selectedCategory, selectedStatus]);

  const fetchArticles = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedCategory !== "all") params.append("category", selectedCategory);
      if (selectedStatus !== "all") params.append("status", selectedStatus);
      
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

  const handleCreate = async () => {
    try {
      const response = await fetch("/api/knowledge-base/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          user_role: user?.role, // Include user role for permission check
          user_id: user?.user_id, // Include user_id for team admin check
        }),
      });

      const result = await response.json();
      
      if (result.success) {
        setShowCreateModal(false);
        resetForm();
        fetchArticles();
      } else {
        alert(result.error || "Failed to create article");
      }
    } catch (error) {
      console.error("Error creating article:", error);
      alert("Failed to create article");
    }
  };

  const handleUpdate = async () => {
    try {
      const response = await fetch(`/api/knowledge-base/articles/${editingArticle.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          user_role: user?.role, // Include user role for permission check
          user_id: user?.user_id, // Include user_id for team admin check
        }),
      });

      const result = await response.json();
      
      if (result.success) {
        setShowCreateModal(false);
        setEditingArticle(null);
        resetForm();
        fetchArticles();
      } else {
        alert(result.error || "Failed to update article");
      }
    } catch (error) {
      console.error("Error updating article:", error);
      alert("Failed to update article");
    }
  };

  const handleDelete = async (id) => {
    const article = articles.find(a => a.id === id);
    setDeleteConfirm({
      articleId: id,
      title: article?.title || "this article"
    });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    
    const { articleId } = deleteConfirm;
    setDeleteConfirm(null);

    try {
      const response = await fetch(`/api/knowledge-base/articles/${articleId}?user_role=${encodeURIComponent(user?.role || '')}&user_id=${encodeURIComponent(user?.user_id || '')}`, {
        method: "DELETE",
      });

      const result = await response.json();
      
      if (result.success) {
        fetchArticles();
      } else {
        alert(result.error || "Failed to delete article");
      }
    } catch (error) {
      console.error("Error deleting article:", error);
      alert("Failed to delete article");
    }
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
  };

  const handleEdit = (article) => {
    setEditingArticle(article);
    setFormData({
      title: article.title,
      content: article.content,
      summary: article.summary || "",
      category: article.category || "General",
      tags: article.tags || [],
      status: article.status || "draft",
    });
    setShowCreateModal(true);
  };

  const resetForm = () => {
    setFormData({
      title: "",
      content: "",
      summary: "",
      category: "General",
      tags: [],
      status: "draft",
    });
    setTagInput("");
    setEditingArticle(null);
  };

  const handleView = (article) => {
    // Use the article data directly from the table for instant display
    setViewingArticle(article);
  };

  const addTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagInput.trim()],
      });
      setTagInput("");
    }
  };

  const removeTag = (tag) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(t => t !== tag),
    });
  };

  const filteredArticles = articles.filter(article => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      article.title?.toLowerCase().includes(query) ||
      article.content?.toLowerCase().includes(query) ||
      article.summary?.toLowerCase().includes(query) ||
      article.tags?.some(tag => tag.toLowerCase().includes(query))
    );
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <Head>
        <title>Knowledge Base - PowerGrid AI Ticketing</title>
        <meta
          name="description"
          content="Knowledge Base Management - PowerGrid AI Ticketing System"
        />
      </Head>

      <header className="sticky top-0 z-30 flex flex-col gap-3 md:flex-row md:items-center md:justify-between bg-white/80 backdrop-blur border-b border-white/40 px-3 sm:px-4 md:px-6 py-3 sm:py-4 shadow-sm">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-all duration-200 active:scale-95"
            aria-label="Toggle menu"
          >
            {sidebarOpen ? (
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700"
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
            )}
          </button>
          <div className="p-1.5 sm:p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg sm:rounded-xl shadow-lg">
            <span className="text-white font-bold text-base sm:text-lg">
              PG
            </span>
          </div>
          <div>
            <p className="text-xs sm:text-lg font-semibold text-gray-900">
              PowerGrid Admin
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 text-sm text-gray-600">
          <span className="hidden lg:inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            All systems operational
          </span>
          <NotificationBell />
          <button
            onClick={handleLogout}
            className="cursor-pointer px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-gray-900 text-white text-xs sm:text-sm font-semibold shadow-lg hover:bg-gray-800 transition-colors whitespace-nowrap"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex relative">
        {/* Backdrop Overlay */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50 z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 30,
              }}
              className="fixed left-0 top-0 z-50 w-64 sm:w-72 md:w-80 lg:w-64 h-screen bg-white/95 backdrop-blur-xl shadow-2xl overflow-y-auto border-r border-gray-200/50"
            >
              <div className="p-4 sm:p-6">
                {/* Sidebar Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <span className="text-white font-bold text-sm">PG</span>
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-semibold text-gray-900">
                        PowerGrid
                      </p>
                      <p className="text-xs text-gray-500">Admin Portal</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-all duration-200 active:scale-95"
                    aria-label="Close menu"
                  >
                    <svg
                      className="w-5 h-5 text-gray-700"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                {/* Navigation */}
                <nav className="space-y-1 sm:space-y-2">
                  <SidebarButton
                    tab="dashboard"
                    icon={<LayoutDashboard size={20} />}
                    label="Dashboard"
                    isActive={pathname === "/admin"}
                    onClick={() => {
                      router.push("/admin");
                      setSidebarOpen(false);
                    }}
                  />
                  <SidebarButton
                    tab="tickets"
                    icon={<Tags size={20} />}
                    label="Tickets"
                    isActive={false}
                    onClick={() => {
                      router.push("/admin");
                      setSidebarOpen(false);
                    }}
                  />
                  <SidebarButton
                    tab="teams"
                    icon={<Users size={20} />}
                    label="Teams & Agents"
                    isActive={false}
                    onClick={() => {
                      router.push("/admin");
                      setSidebarOpen(false);
                    }}
                  />
                  <SidebarButton
                    tab="reports"
                    icon={<ChartNoAxesCombined size={20} />}
                    label="Reports & Analytics"
                    isActive={false}
                    onClick={() => {
                      router.push("/admin");
                      setSidebarOpen(false);
                    }}
                  />
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      router.push("/admin/knowledge-base");
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left flex items-center px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium rounded-lg sm:rounded-xl transition-all duration-300 cursor-pointer ${
                      pathname === "/admin/knowledge-base"
                        ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25"
                        : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                    }`}
                  >
                    <span className="mr-2 sm:mr-3 text-base sm:text-lg">
                      <BookCopy size={20} />
                    </span>
                    Knowledge Base
                  </motion.button>
                  <SidebarButton
                    tab="settings"
                    icon={<Settings size={20} />}
                    label="Settings"
                    isActive={false}
                    onClick={() => {
                      router.push("/admin");
                      setSidebarOpen(false);
                    }}
                  />
                </nav>

                {/* User Profile */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="mt-8 pt-8 border-t border-gray-200"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                      <span className="text-white font-semibold text-sm">
                        {user?.full_name?.charAt(0) || "U"}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {user?.full_name || "User"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {user?.role == "admin" ? "Administrator" : "Employee"}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="flex-1 w-full">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {/* Page Header */}
            <div className="flex items-center justify-between mb-6 sm:mb-8">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
                  <BookOpen className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
                  Knowledge Base
                </h1>
                <p className="text-gray-600 mt-2 text-sm sm:text-base">Manage support articles and documentation</p>
              </div>
              {canEditArticles && (
                <button
                  onClick={() => {
                    resetForm();
                    setShowCreateModal(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base"
                >
                  <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
                  New Article
                </button>
              )}
            </div>

            {/* Filters */}
            <div className="bg-white/80 backdrop-blur-xl rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-500"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <TrendingUp className="w-5 h-5" />
              <span>{filteredArticles.length} article(s)</span>
            </div>
          </div>
        </div>

            {/* Articles Table */}
            {loading ? (
              <div className="text-center py-12 text-gray-600">Loading...</div>
            ) : filteredArticles.length === 0 ? (
              <div className="text-center py-12 text-gray-600">
                <BookOpen className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p>No articles found. Create your first article to get started!</p>
              </div>
            ) : (
              <div className="bg-white/80 backdrop-blur-xl rounded-lg shadow-sm overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Title
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredArticles.map((article) => (
                  <motion.tr
                    key={article.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{article.title}</div>
                      {article.summary && (
                        <div className="text-sm text-gray-500 mt-1 line-clamp-2">
                          {article.summary}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{article.category}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          article.status === "published"
                            ? "bg-green-100 text-green-800"
                            : article.status === "draft"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {article.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(article);
                          }}
                          className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                        >
                          View
                        </button>
                        {canEditArticles ? (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(article);
                              }}
                              className="px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(article.id);
                              }}
                              className="px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              Delete
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Admin only</span>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Create/Edit Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 border-b border-gray-200 bg-white">
                <h2 className="text-2xl font-bold text-gray-900">
                  {editingArticle ? "Edit Article" : "Create New Article"}
                </h2>
              </div>
              <div className="p-6 space-y-4 bg-white">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-400"
                    placeholder="Article title"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Summary
                  </label>
                  <textarea
                    value={formData.summary}
                    onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-400"
                    rows="2"
                    placeholder="Brief summary (shown in search results)"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Content *
                  </label>
                  <textarea
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm bg-white text-gray-900 placeholder:text-gray-400"
                    rows="10"
                    placeholder="Article content (supports Markdown)"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tags
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-400"
                      placeholder="Add a tag and press Enter"
                    />
                    <button
                      onClick={addTag}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center gap-2"
                      >
                        {tag}
                        <button
                          onClick={() => removeTag(tag)}
                          className="hover:text-blue-600"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-white">
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                >
                  Cancel
                </button>
                <button
                  onClick={editingArticle ? handleUpdate : handleCreate}
                  disabled={!formData.title || !formData.content}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingArticle ? "Update" : "Create"}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* View Article Modal */}
        {viewingArticle && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-gray-200 bg-white flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900">View Article</h2>
                <button
                  onClick={() => setViewingArticle(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 hover:text-gray-900"
                  title="Close"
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
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
              <div className="p-6 bg-white overflow-y-auto flex-1">
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-gray-900 mb-4">{viewingArticle.title}</h1>
                  {viewingArticle.summary && (
                    <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4 rounded-r-lg">
                      <p className="text-sm font-medium text-gray-700 mb-1">Summary</p>
                      <p className="text-sm text-gray-700">{viewingArticle.summary}</p>
                    </div>
                  )}
                  <div className="flex gap-4 mb-4 text-sm">
                    <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-700 font-medium">
                      Category: {viewingArticle.category || "General"}
                    </span>
                    <span className={`px-3 py-1 rounded-full font-medium ${
                      viewingArticle.status === "published" ? "bg-green-100 text-green-800" :
                      viewingArticle.status === "draft" ? "bg-yellow-100 text-yellow-800" :
                      "bg-gray-100 text-gray-800"
                    }`}>
                      Status: {viewingArticle.status}
                    </span>
                  </div>
                  {viewingArticle.tags && viewingArticle.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {viewingArticle.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="border-t border-gray-200 pt-6">
                    <div className="space-y-6">
                      <ReactMarkdown
                        components={{
                          h1: ({node, ...props}) => (
                            <h1 className="text-2xl font-bold text-gray-900 mt-8 mb-4 first:mt-0 border-b-2 border-gray-300 pb-3" {...props} />
                          ),
                          h2: ({node, ...props}) => (
                            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3 first:mt-0 border-b border-gray-200 pb-2" {...props} />
                          ),
                          h3: ({node, ...props}) => (
                            <h3 className="text-lg font-bold text-gray-900 mt-5 mb-2.5 first:mt-0" {...props} />
                          ),
                          h4: ({node, ...props}) => (
                            <h4 className="text-base font-bold text-gray-900 mt-4 mb-2 first:mt-0" {...props} />
                          ),
                          p: ({node, ...props}) => (
                            <p className="text-gray-900 leading-relaxed mb-4" {...props} />
                          ),
                          ul: ({node, ...props}) => (
                            <ul className="list-disc ml-6 mb-4 space-y-2 text-gray-900" {...props} />
                          ),
                          ol: ({node, ...props}) => (
                            <ol className="list-decimal ml-6 mb-4 space-y-2 text-gray-900" {...props} />
                          ),
                          li: ({node, ...props}) => (
                            <li className="text-gray-900 leading-relaxed" {...props} />
                          ),
                          strong: ({node, ...props}) => (
                            <strong className="text-gray-900 font-bold" {...props} />
                          ),
                          em: ({node, ...props}) => (
                            <em className="text-gray-900 italic" {...props} />
                          ),
                          code: ({node, inline, ...props}) => (
                            inline ? (
                              <code className="text-gray-900 bg-gray-100 px-2 py-1 rounded text-sm font-mono border border-gray-200" {...props} />
                            ) : (
                              <code className="block text-gray-900 bg-gray-50 px-4 py-3 rounded-lg text-sm font-mono my-4 border border-gray-200 overflow-x-auto" {...props} />
                            )
                          ),
                          pre: ({node, ...props}) => (
                            <pre className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4 overflow-x-auto text-sm font-mono" {...props} />
                          ),
                          blockquote: ({node, ...props}) => (
                            <blockquote className="border-l-4 border-blue-500 pl-4 italic text-gray-700 my-4 bg-blue-50 py-3 rounded-r-lg" {...props} />
                          ),
                          hr: ({node, ...props}) => (
                            <hr className="my-6 border-gray-300" {...props} />
                          ),
                          a: ({node, ...props}) => (
                            <a className="text-blue-600 hover:text-blue-800 underline underline-offset-2 font-medium transition-colors" {...props} />
                          ),
                          table: ({node, ...props}) => (
                            <div className="overflow-x-auto my-4">
                              <table className="min-w-full border-collapse border border-gray-300 rounded-lg" {...props} />
                            </div>
                          ),
                          th: ({node, ...props}) => (
                            <th className="border border-gray-300 px-4 py-2 bg-gray-100 text-left font-bold text-gray-900" {...props} />
                          ),
                          td: ({node, ...props}) => (
                            <td className="border border-gray-300 px-4 py-2 text-gray-900" {...props} />
                          ),
                        }}
                      >
                        {viewingArticle.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-white">
                {canEditArticles && (
                  <>
                    <button
                      onClick={() => {
                        setViewingArticle(null);
                        handleEdit(viewingArticle);
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                    >
                      <Edit className="w-4 h-4" />
                      Update
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Are you sure you want to delete "${viewingArticle.title}"? This action cannot be undone.`)) {
                          handleDelete(viewingArticle.id);
                          setViewingArticle(null);
                        }
                      }}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </>
                )}
                <button
                  onClick={() => setViewingArticle(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden"
            >
              <div className="p-6 border-b border-gray-200 bg-white">
                <h2 className="text-xl font-bold text-gray-900">
                  Delete Article
                </h2>
              </div>
              <div className="p-6 bg-white">
                <p className="text-gray-700 mb-4">
                  Are you sure you want to delete <strong>"{deleteConfirm.title}"</strong>? This action cannot be undone.
                </p>
              </div>
              <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-white">
                <button
                  onClick={cancelDelete}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-700"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
          </div>
        </div>
      </div>
    </div>
  );
}

