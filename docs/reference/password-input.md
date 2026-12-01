# PasswordInput

← [Reference](./README.md)

The one password box for sign-in and change-password. Source: `app/components/PasswordInput.vue` (auto-imported).

It wraps `UInput` with an eye button (`i-lucide-eye` / `i-lucide-eye-off`, labelled `common.actions.showPassword` / `hidePassword`, `aria-pressed` while the text shows) that switches between hidden and plain text. Other attributes (`autocomplete`, `class`, `name`) go to the `<input>`; set `autocomplete` yourself (`current-password` or `new-password`). The temporary password the platform sets uses [`TemporaryPasswordInput`](../../app/components/TemporaryPasswordInput.vue) instead: it is always shown.

| Prop | Type | Notes |
|---|---|---|
| `v-model` | `string` | The password as typed |

```vue
<UFormField :label="t('account.signIn.password')" name="password" required>
  <PasswordInput v-model="state.password" autocomplete="current-password" class="w-full" />
</UFormField>
```
