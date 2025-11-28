import { NextResponse } from 'next/server';
import { 
  getArticleById, 
  updateArticle, 
  deleteArticle,
  getArticleStats 
} from '@/services/knowledge-base.service';

/**
 * GET /api/knowledge-base/articles/[id]
 * Get a single article by ID
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: 'Article ID is required' },
        { status: 400 }
      );
    }

    const article = await getArticleById(id);

    if (!article) {
      return NextResponse.json(
        { error: 'Article not found' },
        { status: 404 }
      );
    }

    // Get statistics
    const stats = await getArticleStats(id);

    return NextResponse.json({
      success: true,
      article,
      stats,
    });
  } catch (error) {
    console.error('KB article GET error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch article', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/knowledge-base/articles/[id]
 * Update an article (admin and super admin only)
 */
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { user_role } = body; // User role passed from client

    if (!id) {
      return NextResponse.json(
        { error: 'Article ID is required' },
        { status: 400 }
      );
    }

    // Permission check: Only admins and super admins can update articles
    // Also check user_id from body (for team admins like admin_software)
    const normalizedRole = user_role?.toLowerCase().replace(/\s+/g, '_') || '';
    const userId = body.user_id?.toLowerCase() || '';
    
    const isRoleAdmin = normalizedRole === 'admin' || normalizedRole === 'super_admin';
    const isUserIdAdmin = userId.startsWith('admin_');
    
    if (!isRoleAdmin && !isUserIdAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Only admins and super admins can update knowledge base articles' },
        { status: 403 }
      );
    }

    // Remove user_role from body before updating
    const { user_role: _, ...updateData } = body;

    const article = await updateArticle(id, updateData);

    return NextResponse.json({
      success: true,
      article,
      message: 'Article updated successfully',
    });
  } catch (error) {
    console.error('KB article PUT error:', error);
    return NextResponse.json(
      { error: 'Failed to update article', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/knowledge-base/articles/[id]
 * Delete an article (admin and super admin only)
 */
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const user_role = searchParams.get('user_role'); // Get user role from query params

    if (!id) {
      return NextResponse.json(
        { error: 'Article ID is required' },
        { status: 400 }
      );
    }

    // Permission check: Only admins and super admins can delete articles
    // Also check user_id from query params (for team admins like admin_software)
    const normalizedRole = user_role?.toLowerCase().replace(/\s+/g, '_') || '';
    const userId = searchParams.get('user_id')?.toLowerCase() || '';
    
    const isRoleAdmin = normalizedRole === 'admin' || normalizedRole === 'super_admin';
    const isUserIdAdmin = userId.startsWith('admin_');
    
    if (!isRoleAdmin && !isUserIdAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized: Only admins and super admins can delete knowledge base articles' },
        { status: 403 }
      );
    }

    await deleteArticle(id);

    return NextResponse.json({
      success: true,
      message: 'Article deleted successfully',
    });
  } catch (error) {
    console.error('KB article DELETE error:', error);
    return NextResponse.json(
      { error: 'Failed to delete article', details: error.message },
      { status: 500 }
    );
  }
}

