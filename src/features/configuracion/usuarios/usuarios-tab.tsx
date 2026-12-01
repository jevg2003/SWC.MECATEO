"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/reui/badge";
import { SelectField, TextField } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { inviteMemberInput } from "@/contracts/members";
import { fetchMembers, inviteMember, setMemberActive } from "../api";

const QUERY_KEY = ["members.list"];
const ROLES = [
  { value: "USER", label: "Usuario" },
  { value: "ADMIN", label: "Administrador" },
];

export function UsuariosTab() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: fetchMembers, retry: false });
  const invite = useMutation({ mutationFn: inviteMember, onSuccess: () => (form.reset(), refresh()) });
  const toggle = useMutation({ mutationFn: setMemberActive, onSettled: refresh });
  const form = useForm({
    defaultValues: { email: "", role: "USER" as "ADMIN" | "USER" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: inviteMemberInput },
    onSubmit: ({ value }) => invite.mutate(inviteMemberInput.parse(value)),
  });
  const error = invite.error ?? toggle.error;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <form
        noValidate
        aria-label="Invitar usuario"
        className="flex max-w-md flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <p className="text-sm text-muted-foreground">
          La invitación no envía correo. Agregue también el correo a la política de Cloudflare Access; sin ese paso la persona no puede entrar.
        </p>
        <FieldGroup>
          <form.Field name="email">{(field) => <TextField field={field} label="Correo" type="email" autoComplete="off" />}</form.Field>
          <form.Field name="role">{(field) => <SelectField field={field} label="Rol" items={ROLES} />}</form.Field>
        </FieldGroup>
        <Button type="submit" className="self-start" disabled={invite.isPending}>
          Invitar
        </Button>
        {invite.isSuccess && <p role="status" className="text-sm text-muted-foreground">Usuario {invite.data.email} registrado.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      </form>

      {query.isError ? (
        <p role="alert" className="text-sm text-destructive">No se pudieron cargar los usuarios.</p>
      ) : !query.data ? (
        <p className="text-sm text-muted-foreground">Cargando usuarios…</p>
      ) : (
        <ul aria-label="Usuarios" className="flex flex-col divide-y">
          {query.data.members.map((member) => (
            <li key={member.email} className="flex flex-wrap items-center gap-2 py-3">
              <span className="w-full min-w-0 text-sm font-medium break-words sm:w-auto sm:flex-1">{member.email}</span>
              <Badge variant="invert-light">{member.role === "ADMIN" ? "Administrador" : "Usuario"}</Badge>
              <Badge variant={member.active ? "success-light" : "warning-light"}>{member.active ? "Activo" : "Desactivado"}</Badge>
              <Button
                variant={member.active ? "destructive" : "outline"}
                size="sm"
                disabled={toggle.isPending}
                aria-label={`${member.active ? "Desactivar" : "Activar"} ${member.email}`}
                onClick={() => toggle.mutate({ email: member.email, active: !member.active })}
              >
                {member.active ? "Desactivar" : "Activar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
