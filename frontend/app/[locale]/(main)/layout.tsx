import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { routing } from "@/src/i18n/routing";
import Menu from "@/src/widgets/Menu";
import Footer from "@/src/widgets/Footer";
import QueryProvider from "@/src/shared/query/queryProvider";
import AuthSyncProvider from "@/src/features/auth/ui/AuthSyncProvider";
import { NoticeHost } from "@/src/shared/ui/NoticeHost";
import { pickClientMessages } from "@/src/i18n/clientMessages";

export const dynamic = "force-static";


export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();
  const clientMessages = pickClientMessages(messages);

  return (
    <NextIntlClientProvider messages={clientMessages}>
      <QueryProvider>
        <AuthSyncProvider currentLocale={locale}>
          <Menu />
          {children}
          <Footer />
          <NoticeHost />
        </AuthSyncProvider>
      </QueryProvider>
    </NextIntlClientProvider>
  );
}
