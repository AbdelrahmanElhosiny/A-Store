import { getIn, useFormikContext } from "formik";
import { useMemo } from "react";
import { useTourForm } from "./tourForms";

const isFilled = (value: unknown) =>
  typeof value === "string" ? value.trim() !== "" : value !== null && value !== undefined;

// Lets the guided tour fill in the <Formik> it's in. Draws nothing. In a file
// of its own: the header's search uses tourForms, and must not load Formik.
// `needs`: a field that's only ready with this value. Keep it outside the render.
const FormikTourForm: React.FC<{ id: string; needs?: Record<string, unknown> }> = ({ id, needs }) => {
  const { values, errors, submitCount, isSubmitting, isValid, dirty, setValues, handleSubmit } =
    useFormikContext<Record<string, unknown>>();

  const api = useMemo(
    () => ({
      fill: (filled: Record<string, unknown>) => {
        setValues((current) => ({ ...current, ...filled }));
      },
      isReady: (fields: string[]) =>
        fields.every((name) => {
          const value = getIn(values, name);
          const isRight = needs && name in needs ? value === needs[name] : isFilled(value);
          return isRight && getIn(errors, name) === undefined;
        }),
      // Stays true while the errors are put right, so the lit part doesn't
      // shrink away from the field being typed in. A save under way without
      // errors isn't refused.
      hasFailed: () => submitCount > 0 && !(isSubmitting && isValid),
      submit: () => handleSubmit(),
      hasTyped: () => dirty,
    }),
    [needs, values, errors, submitCount, isSubmitting, isValid, dirty, setValues, handleSubmit],
  );
  useTourForm(id, api);

  return null;
};

export default FormikTourForm;
