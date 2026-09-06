import { redirect } from 'next/navigation';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const forwarded = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined) return;
    if (Array.isArray(value)) value.forEach((item) => forwarded.append(key, item));
    else forwarded.set(key, value);
  });

  redirect(`/f/f4-b${forwarded.size ? `?${forwarded.toString()}` : ''}`);
}
