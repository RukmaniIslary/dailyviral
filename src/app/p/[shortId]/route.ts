import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ shortId: string }> }) {
  const { shortId } = await params;

  const post = await prisma.post.findUnique({
    where: { shortId },
    select: { slug: true, status: true },
  });

  if (!post || post.status !== 'PUBLISHED') {
    return NextResponse.redirect(new URL('/', _req.url));
  }

  return NextResponse.redirect(new URL(`/post/${post.slug}`, _req.url), 301);
}
