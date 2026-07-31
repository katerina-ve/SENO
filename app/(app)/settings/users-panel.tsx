"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";

import type { User } from "@/lib/db/schema";
import {
  createUser,
  setUserActive,
  type UserFormState,
} from "@/lib/users/actions";
import { USER_ROLES, USER_ROLE_LABELS } from "@/shared/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const initialState: UserFormState = {};

export function UsersPanel({
  users,
  currentUserId,
}: {
  users: User[] | null;
  currentUserId: string;
}) {
  const [state, formAction, pending] = useActionState(
    createUser,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (state.success) {
      toast.success("Пользователь создан");
      formRef.current?.reset();
    }
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Команда</CardTitle>
          <CardDescription>
            Роли: администратор — полный доступ; SMM-специалист — конкуренты,
            план и материалы; контент-мейкер — утверждённые материалы и статусы.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {users === null ? (
            <p className="text-sm text-muted-foreground">
              Не удалось загрузить пользователей: база данных недоступна.
            </p>
          ) : users.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Пользователей пока нет. Выполните <code>npm run db:seed</code>,
              чтобы создать администратора.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Имя</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Роль</TableHead>
                  <TableHead className="text-right">Активен</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {USER_ROLE_LABELS[user.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch
                        checked={user.isActive}
                        disabled={user.id === currentUserId}
                        aria-label={`Активность: ${user.name}`}
                        onCheckedChange={(checked) =>
                          startTransition(() =>
                            setUserActive(user.id, checked)
                          )
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Новый пользователь</CardTitle>
          <CardDescription>
            Пароль передайте сотруднику лично — в системе он хранится только в
            виде хеша.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            ref={formRef}
            action={formAction}
            className="grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div className="space-y-2">
              <Label htmlFor="new-user-name">Имя</Label>
              <Input id="new-user-name" name="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-user-email">Email</Label>
              <Input id="new-user-email" name="email" type="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-user-password">Пароль</Label>
              <Input
                id="new-user-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-user-role">Роль</Label>
              <Select name="role" defaultValue="smm">
                <SelectTrigger id="new-user-role" className="w-full">
                  <SelectValue placeholder="Выберите роль" />
                </SelectTrigger>
                <SelectContent>
                  {USER_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {USER_ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={pending}>
                {pending ? "Создаём…" : "Создать пользователя"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
