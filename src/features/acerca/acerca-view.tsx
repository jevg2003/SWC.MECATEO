import Link from "next/link";
import type { ReactNode } from "react";
import { SettingsContent, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import { DEFAULT_THRESHOLDS } from "@/core/rules/thresholds";

const linkClass = "underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SettingsSection>
      <SettingsHeader>
        <SettingsTitle>{title}</SettingsTitle>
      </SettingsHeader>
      <SettingsContent>{children}</SettingsContent>
    </SettingsSection>
  );
}

/** What the tool is, how it computes signals, data licenses and privacy. */
export function AcercaView() {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Section title="Qué es y qué no es">
        <p>
          Esta herramienta reúne en un solo lugar los datos que la comercializadora de café usa para comprar y vender: la TRM, el precio interno y el cierre del contrato C que
          publica la Federación Nacional de Cafeteros, y las noticias del sector. Los convierte en avisos fáciles de revisar.
        </p>
        <p className="font-medium text-foreground">Es una herramienta independiente, sin relación ni aval de las entidades que publican los datos.</p>
        <p>
          No es una fuente oficial, no da asesoría financiera ni legal, y no reemplaza revisar el dato original. Cada aviso enlaza al registro de donde salió para que pueda
          comprobarlo.
        </p>
      </Section>

      <Section title="Cómo se generan los avisos">
        <p>
          Los avisos salen de reglas escritas, con umbrales visibles. No hay un puntaje opaco. Por ejemplo, un día de TRM es atípico si se mueve al menos {DEFAULT_THRESHOLDS.trmDailyMovePct}%
          frente al día anterior, y pasa a alerta desde {DEFAULT_THRESHOLDS.trmDailyAlertPct}%.
        </p>
        <p>
          Puede cambiar los umbrales y los términos de noticias en{" "}
          <Link href="/configuracion?tab=reglas" className={linkClass}>
            Reglas y preferencias
          </Link>
          . Los cambios se guardan solo en su navegador.
        </p>
      </Section>

      <Section title="Licencias de los datos">
        <ul className="flex list-disc flex-col gap-1 ps-5">
          <li>TRM (datos.gov.co): CC BY-SA 4.0, con atribución a la Superintendencia Financiera de Colombia.</li>
          <li>Federación Nacional de Cafeteros: sus términos permiten solo uso personal sin autorización escrita. Los precios se ingresan a mano, con enlace a la fuente.</li>
          <li>Medios: solo titular, fecha y enlace; los derechos son de cada medio.</li>
          <li>Google News: términos de uso personal y no comercial. Está registrada pero inactiva.</li>
        </ul>
        <p>
          Puede ver el estado de cada fuente en{" "}
          <Link href="/configuracion?tab=fuentes" className={linkClass}>
            Fuentes
          </Link>
          .
        </p>
      </Section>

      <Section title="Privacidad">
        <p>
          El acceso se controla con Cloudflare Access: la aplicación solo conoce el correo con el que inicia sesión y el rol que le asignó el Administrador. Las preferencias y el
          estado de los avisos quedan en su navegador. No usamos analítica ni seguimiento.
        </p>
        <p>Ley 1581 de 2012: el único dato personal que la aplicación trata es el correo de inicio de sesión, y solo para controlar el acceso.</p>
      </Section>
    </div>
  );
}
