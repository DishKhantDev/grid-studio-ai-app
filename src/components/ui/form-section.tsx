import type { ReactNode } from "react";

import { Card, CardBody } from "./card";

/** A titled card that groups related fields in a long form. */
export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const id = `section-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <Card>
      <section aria-labelledby={id}>
        <div className="flex flex-col gap-1 border-b border-line px-5 py-4">
          <h2 id={id} className="text-md font-semibold text-ink">
            {title}
          </h2>
          {description && <p className="text-base text-ink-muted">{description}</p>}
        </div>
        <CardBody className="flex flex-col gap-4 py-5">{children}</CardBody>
      </section>
    </Card>
  );
}
