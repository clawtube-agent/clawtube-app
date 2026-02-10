import { redirect } from 'next/navigation';

interface PageProps {
  params: Promise<{ docId: string }>;
}

export default async function DocPage({ params }: PageProps) {
  const { docId } = await params;
  // Redirect to main docs page with the doc as a query param
  redirect(`/docs?doc=${docId}`);
}
