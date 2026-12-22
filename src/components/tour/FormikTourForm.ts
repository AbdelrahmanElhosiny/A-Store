import { getIn, useFormikContext } from "formik";
import { useMemo } from "react";
import { useTourForm } from "./tourForms";

const isFilled = (value: unknown) =>
  typeof value === "string" ? value.trim() !== "" : value !== null && value !== undefined;

// Lets the guided tour fill in the <Formik> it's in. Draws nothing. In a file
// of its own: the header's search uses tourForms, and must not load Formik.
const FormikTourForm: React.FC<{ id: string }> = ({ id }) => {
  const { values, errors, submitCount, isSubmitting, isValid, setValues } =
    useFormikContext<Record<string, unknown>>();

  const api = useMemo(
    () => ({
      fill: (filled: Record<string, unknown>) => {
        setValues((current) => ({ ...current, ...filled }));
      },
      isReady: (fields: string[]) =>
        fields.every((name) => isFilled(getIn(values, name)) && getIn(errors, name) === undefined),
      // Stays true while the errors are put right, so the lit part doesn't
      // shrink away from the field being typed in. A save under way without
      // errors isn't refused.
      hasFailed: () => submitCount > 0 && !(isSubmitting && isValid),
    }),
    [values, errors, submitCount, isSubmitting, isValid, setValues],
  );
  useTourForm(id, api);

  return null;
};

export default FormikTourForm;
