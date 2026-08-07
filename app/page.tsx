import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export default async function Home(): Promise<React.JSX.Element> {
  const { userId } = await auth();
  redirect(userId ? '/dashboard' : '/login');
}