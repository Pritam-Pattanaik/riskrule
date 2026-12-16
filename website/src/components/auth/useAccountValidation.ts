import { useState, type FocusEvent, type FormEvent } from 'react';

/** Show field errors after the user leaves a field or tries to submit. */
export function useAccountValidation(errors: Record<string, string | undefined>) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  function onBlur(event: FocusEvent<HTMLFormElement>) {
    const id = event.target.id;
    if (id in errors) setTouched(previous => ({ ...previous, [id]: true }));
  }
  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const first = Object.keys(errors).find(id => errors[id]);
    if (first) event.currentTarget.querySelector<HTMLElement>('#' + first)?.focus();
    return !first;
  }
  function errorFor(id: string) {
    return submitted || touched[id] ? errors[id] : undefined;
  }
  return { onBlur, validate, errorFor };
}
