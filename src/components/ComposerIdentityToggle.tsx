import { useI18n } from "../lib/language";

export function ComposerIdentityToggle({
  anonymous,
  disabled,
  onToggle,
}: {
  anonymous: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      className="composer-identity-toggle"
      aria-label={t("composer.anonymousIdentity")}
      aria-pressed={anonymous}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
      type="button"
    >
      <span className="material-symbols-outlined" aria-hidden="true">{anonymous ? "person_off" : "person"}</span>
      {t(anonymous ? "composer.identityAnonymous" : "composer.identityNamed")}
    </button>
  );
}
