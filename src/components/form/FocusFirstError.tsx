import { useEffect, useRef } from "react";
import { getIn, useFormikContext } from "formik";

interface Props {
  formRef: React.RefObject<HTMLFormElement>;
  // the fields in the order they appear; a row's field by its path,
  // "variants[0].price"
  names: string[];
}

// After a submit that fails validation, moves focus to the first field in
// error, so keyboard and screen reader users land on what needs fixing. A
// whole-form message with no field of its own is found by its
// data-error-for name (it needs tabIndex -1).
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
    const name = names.find((key) => typeof getIn(errors, key) === "string");
    const item = name
      ? formRef.current?.elements.namedItem(name) ??
        formRef.current?.querySelector(`[data-error-for="${name}"]`)
      : null;
    // a radio group's name finds every radio: the first one takes focus
    const field = item instanceof RadioNodeList ? item[0] : item;
    if (field instanceof HTMLElement) field.focus();
  }, [submitCount, isSubmitting, isValidating, errors, names, formRef]);

  return null;
};

export default FocusFirstError;
