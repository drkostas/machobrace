export type IEither<T, U> = { success: true; data: T } | { success: false; error: U };
