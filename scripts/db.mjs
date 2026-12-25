import postgres from "postgres";
export const url = process.env.DATABASE_URL ?? "postgres://yaglux@127.0.0.1:54329/yaglux";
export const connect = (u = url) => postgres(u, { max: 4, prepare: false, onnotice: () => {}, types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } } });
