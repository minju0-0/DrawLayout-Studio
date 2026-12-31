import { Sandbox } from '@/components/sandbox/Sandbox';

export const metadata = { title: 'Compiler sandbox · DrawLayout Studio' };
export const dynamic = 'force-dynamic';

export default function SandboxPage() {
  return <Sandbox cloudEnabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY)} />;
}
