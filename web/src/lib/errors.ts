export interface ApiErrorShape {
  detail: string;
  code: string;
  fields: Record<string, string>;
}
