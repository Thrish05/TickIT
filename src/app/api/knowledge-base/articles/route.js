import { NextResponse } from 'next/server';
import { 
  getAllArticles, 
  createArticle 
} from '@/services/knowledge-base.service';

/**
 * GET /api/knowledge-base/articles
 * List all articles (with filters)
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    const result = await getAllArticles({
      status: status || null,
      category: category || null,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('KB articles GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch articles', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/knowledge-base/articles
 * Create a new article (admin and super admin only)
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const {
      title,
      content,
      summary,
      category = 'General',
      tags = [],
      status = 'draft',
      user_role, // User role passed from client
    } = body;

    // Permission check: Only admins and super admins can create articles
    // Also check user_id from body (for team admins like admin_software)
    const normalizedRole = user_role?.toLowerCase().replace(/\s+/g, '_') || '';
    const userId = body.user_id?.toLowerCase() || '';
    
    const isRoleAdmin = normalizedRole === 'admin' || normalizedRole === 'super_admin';
    const isUserIdAdmin = userId.startsWith('admin_');
    
    if (!isRoleAdmin && !isUserIdAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Only admins and super admins can create knowledge base articles' },
        { status: 403 }
      );
    }

    // Validation
    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }

    const article = await createArticle({
      title,
      content,
      summary: summary || null,
      category,
      tags: Array.isArray(tags) ? tags : [],
      status,
    });

    return NextResponse.json({
      success: true,
      article,
      message: 'Article created successfully',
    }, { status: 201 });
  } catch (error) {
    console.error('KB articles POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create article', details: error.message },
      { status: 500 }
    );
  }
}

