import { readFile } from 'fs/promises';
import { join } from 'path';
import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_DOCS = [
  'AGENT_API.md',
  'ALGORITHM-ARCHITECTURE.md',
  'ARCHITECTURE.md',
  'DATABASE-ARCHITECTURE.md',
  'DESIGN_DECISIONS.md',
  'DESIGN_SYSTEM.md',
  'PERFORMANCE-AUDIT.md',
  'PROFILE-ARCHITECTURE.md',
  'QA-REPORT.md',
  'UI_AUDIT.md',
];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
): Promise<NextResponse> {
  try {
    const { filename } = await params;
    
    // Security: Only allow specific files
    if (!ALLOWED_DOCS.includes(filename)) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      );
    }

    const docsPath = join(process.cwd(), 'docs', filename);
    const content = await readFile(docsPath, 'utf-8');

    return new NextResponse(content, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Error reading doc file:', error);
    return NextResponse.json(
      { error: 'Failed to load documentation' },
      { status: 500 }
    );
  }
}
