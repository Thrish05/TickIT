import SupportKnowledgeBasePage from "@/components/SupportKnowledgeBasePage";

export default function KnowledgeBasePage() {
  return <SupportKnowledgeBasePage />;

  const categories = [
    "General",
    "Network",
    "Software",
    "Hardware",
    "Account",
    "Security",
  ];

  useEffect(() => {
    fetchArticles();
  }, [selectedCategory]);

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

  // Determine back button destination based on user role
  const getBackDestination = () => {
    if (!user) return "/login";
    const userRole = (user.role || "").toLowerCase();
    if (
      userRole === "admin" ||
      userRole === "super admin" ||
      userRole === "super_admin"
    ) {
      return "/admin";
    } else if (userRole === "support employee") {
      return "/support";
    } else {
      return "/employee";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-white/80 backdrop-blur border-b border-white/40 px-4 md:px-6 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(getBackDestination())}
            className="p-2 hover:bg-gray-100 rounded-lg transition-all duration-200"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-gray-700" />
          </button>
          <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg shadow-lg">
            <span className="text-white font-bold text-lg">PG</span>
          </div>
          <div>
            <p className="text-lg font-semibold text-gray-900">
              Knowledge Base
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Page Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
            <BookOpen className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
            Knowledge Base
          </h1>
          <p className="text-gray-600 mt-2 text-sm sm:text-base">
            Browse support articles and documentation
          </p>
        </div>

        {/* Filters */}
        <div className="bg-white/80 backdrop-blur-xl rounded-lg shadow-sm p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <BookOpen className="w-5 h-5" />
              <span>{filteredArticles.length} article(s)</span>
            </div>
          </div>
        </div>

        {/* Articles Grid */}
        {loading ? (
          <div className="text-center py-12 text-gray-600">
            Loading articles...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="text-center py-12 text-gray-600">
            <BookOpen className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p>No articles found. Try adjusting your search or filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((article) => (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.02 }}
                className="bg-white/80 backdrop-blur-xl rounded-lg shadow-sm p-6 cursor-pointer hover:shadow-md transition-all"
                onClick={() => handleView(article)}
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                    {article.title}
                  </h3>
                </div>
                {article.summary && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-3">
                    {article.summary}
                  </p>
                )}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                    {article.category || "General"}
                  </span>
                  {article.tags && article.tags.length > 0 && (
                    <div className="flex items-center gap-1">
                      <Tag className="w-3 h-3 text-gray-400" />
                      <span className="text-xs text-gray-500">
                        {article.tags.slice(0, 2).join(", ")}
                        {article.tags.length > 2 &&
                          ` +${article.tags.length - 2}`}
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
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
                <h2 className="text-2xl font-bold text-gray-900">
                  Article Details
                </h2>
                <button
                  onClick={() => setViewingArticle(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600 hover:text-gray-900"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 bg-white overflow-y-auto flex-1">
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-gray-900 mb-4">
                    {viewingArticle.title}
                  </h1>
                  {viewingArticle.summary && (
                    <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-4 rounded-r-lg">
                      <p className="text-sm font-medium text-gray-700 mb-1">
                        Summary
                      </p>
                      <p className="text-sm text-gray-700">
                        {viewingArticle.summary}
                      </p>
                    </div>
                  )}
                  <div className="flex gap-4 mb-4 text-sm">
                    <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-700 font-medium">
                      Category: {viewingArticle.category || "General"}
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
                          h1: ({ node, ...props }) => (
                            <h1
                              className="text-2xl font-bold text-gray-900 mt-8 mb-4 first:mt-0 border-b-2 border-gray-300 pb-3"
                              {...props}
                            />
                          ),
                          h2: ({ node, ...props }) => (
                            <h2
                              className="text-xl font-bold text-gray-900 mt-6 mb-3 first:mt-0 border-b border-gray-200 pb-2"
                              {...props}
                            />
                          ),
                          h3: ({ node, ...props }) => (
                            <h3
                              className="text-lg font-bold text-gray-900 mt-5 mb-2.5 first:mt-0"
                              {...props}
                            />
                          ),
                          p: ({ node, ...props }) => (
                            <p
                              className="text-gray-900 leading-relaxed mb-4"
                              {...props}
                            />
                          ),
                          ul: ({ node, ...props }) => (
                            <ul
                              className="list-disc ml-6 mb-4 space-y-2 text-gray-900"
                              {...props}
                            />
                          ),
                          ol: ({ node, ...props }) => (
                            <ol
                              className="list-decimal ml-6 mb-4 space-y-2 text-gray-900"
                              {...props}
                            />
                          ),
                          li: ({ node, ...props }) => (
                            <li
                              className="text-gray-900 leading-relaxed"
                              {...props}
                            />
                          ),
                          strong: ({ node, ...props }) => (
                            <strong
                              className="text-gray-900 font-bold"
                              {...props}
                            />
                          ),
                          em: ({ node, ...props }) => (
                            <em className="text-gray-900 italic" {...props} />
                          ),
                          code: ({ node, inline, ...props }) =>
                            inline ? (
                              <code
                                className="text-gray-900 bg-gray-100 px-2 py-1 rounded text-sm font-mono border border-gray-200"
                                {...props}
                              />
                            ) : (
                              <code
                                className="block text-gray-900 bg-gray-50 px-4 py-3 rounded-lg text-sm font-mono my-4 border border-gray-200 overflow-x-auto"
                                {...props}
                              />
                            ),
                          pre: ({ node, ...props }) => (
                            <pre
                              className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4 overflow-x-auto text-sm font-mono"
                              {...props}
                            />
                          ),
                          blockquote: ({ node, ...props }) => (
                            <blockquote
                              className="border-l-4 border-blue-500 pl-4 italic text-gray-700 my-4 bg-blue-50 py-3 rounded-r-lg"
                              {...props}
                            />
                          ),
                          a: ({ node, ...props }) => (
                            <a
                              className="text-blue-600 hover:text-blue-800 underline underline-offset-2 font-medium transition-colors"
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
              <div className="p-6 border-t border-gray-200 flex justify-end gap-3 bg-white">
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
      </div>
    </div>
  );
}
