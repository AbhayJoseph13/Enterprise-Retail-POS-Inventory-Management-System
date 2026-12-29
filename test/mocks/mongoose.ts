export class Schema {
  constructor(public definition?: any, public options?: any) {}
  index() {
    return this;
  }
}
export interface Document {}
export const model = (name: string, schema?: any) => ({
  find: () => ({ sort: () => ({ limit: () => ({ lean: () => [] }) }) }),
  findOne: () => ({ lean: () => null }),
});
export default {
  Schema,
  model,
};
