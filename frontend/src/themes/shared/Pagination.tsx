import Link from "next/link";

export function Pagination({
  page,
  pages,
  hrefFor,
}: {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
}) {
  if (pages <= 1) return null;
  const numbers: number[] = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const end = Math.min(pages, Math.max(page + 2, 5));
  for (let index = start; index <= end; index += 1) numbers.push(index);
  return (
    <nav className="pagination" aria-label="分页">
      {page > 1 ? (
        <Link className="pagination__link" href={hrefFor(page - 1)}>
          ← 上一页
        </Link>
      ) : (
        <span className="pagination__link is-disabled">← 上一页</span>
      )}
      <span className="pagination__numbers">
        {numbers.map((number) =>
          number === page ? (
            <span key={number} className="pagination__num is-active" aria-current="page">
              {number}
            </span>
          ) : (
            <Link key={number} className="pagination__num" href={hrefFor(number)}>
              {number}
            </Link>
          )
        )}
      </span>
      {page < pages ? (
        <Link className="pagination__link" href={hrefFor(page + 1)}>
          下一页 →
        </Link>
      ) : (
        <span className="pagination__link is-disabled">下一页 →</span>
      )}
    </nav>
  );
}
