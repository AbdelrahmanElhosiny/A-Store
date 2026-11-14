import { useEffect, useRef } from "react";
import { useFormikContext } from "formik";

interface Props {
  formRef: React.RefObject<HTMLFormElement>;
  names: string[]; // the fields in the order they appear
}

// After a submit that fails validation, moves focus to the first field in
// error, so keyboard and screen reader users land on what needs fixing.
const FocusFirstError: React.FC<Props> = ({ formRef, names }) => {
  const { submitCount, isSubmitting, isValidating, errors } = useFormikContext<
    Record<string, unknown>
  >();
  const handled = useRef(0);

  useEffect(() => {
    // resetForm sets the count back to 0
    if (submitCount < handled.current) handled.current = submitCount;
    if (isSubmitting || isValidating || submitCount === handled.current) return;
    handled.current = submitCount;
    const name = names.find((key) => errors[key]);
    const field = name ? formRef.current?.elements.namedItem(name) : null;
    if (field instanceof HTMLElement) field.focus();
  }, [submitCount, isSubmitting, isValidating, errors, names, formRef]);

  return null;
};

export default FocusFirstError;
