import { NextResponse } from 'next/server';
import { createArticle } from '@/services/knowledge-base.service';

/**
 * POST /api/knowledge-base/articles/from-ticket
 * Create a knowledge base article from a resolved ticket
 * This endpoint allows employees (support team members) to create KB articles from tickets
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
      status = 'published', // Default to published for ticket-based articles
    } = body;

    // Validation
    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }

    // No permission check - employees can create KB articles from tickets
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
      message: 'Article created successfully from ticket',
    }, { status: 201 });
  } catch (error) {
    console.error('KB articles from-ticket POST error:', error);
    return NextResponse.json(
      { error: 'Failed to create article', details: error.message },
      { status: 500 }
    );
  }
}


