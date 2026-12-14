import { Pagination } from "react-bootstrap";

type Props = {
  currentPage: number;
  totalPages: number;
  disabled: boolean;
  onChange: (page: number) => void;
};

const pageNumber = new Intl.NumberFormat("ru-RU");

export default function OrbitPagination({ currentPage, totalPages, disabled, onChange }: Props) {
  if (totalPages <= 1) return null;

  const firstVisible = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  const lastVisible = Math.min(totalPages, firstVisible + 2);
  const visiblePages = Array.from(
    { length: lastVisible - firstVisible + 1 },
    (_, index) => firstVisible + index,
  );

  return (
    <nav className="orbit-pagination" aria-label="Страницы каталога орбит">
      <Pagination className="orbit-pagination-controls">
        <Pagination.First aria-label="Первая страница" disabled={disabled || currentPage === 1} onClick={() => onChange(1)} />
        <Pagination.Prev aria-label="Предыдущая страница" disabled={disabled || currentPage === 1} onClick={() => onChange(currentPage - 1)} />
        {visiblePages.map((page) => (
          <Pagination.Item
            key={page}
            active={page === currentPage}
            activeLabel=""
            aria-current={page === currentPage ? "page" : undefined}
            disabled={disabled}
            onClick={page === currentPage ? undefined : () => onChange(page)}
          >
            {page}
          </Pagination.Item>
        ))}
        <Pagination.Next aria-label="Следующая страница" disabled={disabled || currentPage === totalPages} onClick={() => onChange(currentPage + 1)} />
        <Pagination.Last aria-label="Последняя страница" disabled={disabled || currentPage === totalPages} onClick={() => onChange(totalPages)} />
      </Pagination>
      <p className="orbit-pagination-status">
        Страница {pageNumber.format(currentPage)} из {pageNumber.format(totalPages)}
      </p>
    </nav>
  );
}
