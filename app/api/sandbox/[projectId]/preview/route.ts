import { NextRequest, NextResponse } from 'next/server';
import { getPreviewUrl } from '@/lib/sandbox/manager';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params;
    const url = await getPreviewUrl(projectId, 3000);
    return NextResponse.json({ url });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
