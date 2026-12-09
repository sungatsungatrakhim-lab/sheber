"use client";

// Шаблон юридических страниц. Текст — черновик-структура,
// финальную редакцию должен утвердить заказчик / юрист.

import { AppShell, Page } from "./AppShell";
import { BackHeader } from "./ui";

export function LegalPage({ title, sections }: { title: string; sections: { h: string; p: string }[] }) {
  return (
    <AppShell header={false}>
      <BackHeader title={title} />
      <Page className="max-w-3xl pt-4">
        <article className="space-y-5 rounded-3xl border border-line bg-white p-5 leading-relaxed sm:p-8">
          <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
            Черновик. Реквизиты в квадратных скобках и окончательный текст заполняет заказчик или юрист перед запуском.
          </p>
          {sections.map((s) => (
            <section key={s.h}>
              <h2 className="mb-1 text-lg font-bold">{s.h}</h2>
              <p className="text-ink/90">{s.p}</p>
            </section>
          ))}
        </article>
      </Page>
    </AppShell>
  );
}
