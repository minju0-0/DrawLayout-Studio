import { SignUp } from '@clerk/nextjs';
import { Boxes } from 'lucide-react';

export default function SignupPage(): React.JSX.Element {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-[#0b0d12] px-4 py-16">
      <div className="flex items-center gap-2 text-white/90">
        <Boxes size={22} className="text-sky-400" />
        <span className="text-lg font-semibold tracking-tight">DrawLayout Studio</span>
      </div>
      <SignUp path="/login/signup" routing="path" signInUrl="/login" appearance={{
          elements: {
            rootBox: 'w-full max-w-sm',
            card: 'bg-white/5 border border-white/10 shadow-2xl shadow-black/40',
            headerTitle: 'text-white',
            headerSubtitle: 'text-white/60',
            socialButtonsBlockButton: 'border-white/10 hover:bg-white/5',
            dividerLine: 'bg-white/10',
            dividerText: 'text-white/40',
            formFieldLabel: 'text-white/70',
            formFieldInput: 'bg-white/5 border-white/10 text-white',
            footerActionText: 'text-white/50',
            footerActionLink: 'text-sky-400 hover:text-sky-300',
            identityPreviewText: 'text-white/70',
            identityPreviewEditButton: 'text-sky-400',
          },
        }}
      />
    </main>
  );
}