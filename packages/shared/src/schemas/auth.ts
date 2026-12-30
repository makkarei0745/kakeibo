import { z } from 'zod';

export const registerBodySchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
  displayName: z.string().min(1).max(64).optional(),
});

export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

/** アカウント削除。パスワードユーザーは password、パスキーのみの場合は登録メールを confirmEmail に入力 */
export const deleteAccountBodySchema = z
  .object({
    password: z.string().min(1).max(128).optional(),
    confirmEmail: z.string().email().max(254).optional(),
  })
  .refine((d) => Boolean(d.password?.length || d.confirmEmail), {
    message: 'パスワードまたはメールアドレスの確認が必要です。',
  });

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;