import { useEffect, useRef } from "react";
import { Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { applyMaxHeight, deleteOrbit, fetchOrbits, setMaxHeight, setOrbitPage } from "./orbitsSlice";
import OrbitPagination from "./OrbitPagination";
import { DEFAULT_IMAGE } from "./types";

export default function GridPage() {
  const dispatch = useAppDispatch();
  const {
    items, maxHeight, appliedMaxHeight, loading, dataSource,
    currentPage, totalPages, catalogVersion, error,
  } = useAppSelector((state) => state.orbits);
  const user = useAppSelector((state) => state.auth.user);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const request = dispatch(fetchOrbits({ maxHeight: appliedMaxHeight, page: currentPage }));
    return () => request.abort();
  }, [appliedMaxHeight, catalogVersion, currentPage, dispatch, user?.id]);

  function changePage(page: number) {
    dispatch(setOrbitPage(page));
    heading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <main className="page orbit-grid-page">
      <h1 ref={heading}>Плитка типов орбит</h1>
      <form
        className="orbit-filter"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch(applyMaxHeight(maxHeight));
        }}
      >
        <label htmlFor="max-height">Максимальная высота, км</label>
        <div className="filter-controls">
          <Form.Range
            id="max-height"
            min={0}
            max={40000}
            step={100}
            value={maxHeight}
            onChange={(event) => dispatch(setMaxHeight(Number(event.target.value)))}
          />
          <output>{maxHeight} км</output>
          <button type="submit" disabled={loading > 0}>Показать</button>
        </div>
      </form>
      {dataSource === "mock" && (
        <p className="mock-notice">Показаны демонстрационные данные.</p>
      )}
      <div className="cards-grid">
        {items.map((orbit) => (
          <article className="orbit-card" key={orbit.id}>
            <Link
              to={`/?id=${orbit.id}`}
              className="orbit-card-link"
              aria-label={`Подробнее об орбите «${orbit.name}»`}
            >
              <img
                src={orbit.image || DEFAULT_IMAGE}
                alt={`Изображение: ${orbit.name}`}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = DEFAULT_IMAGE;
                }}
              />
              <div className="card-content">
                <h2>{orbit.name}</h2>
                <p>Высота: {orbit.height === null ? "не указана" : `${orbit.height} км`}</p>
                <p>Наклонение: {orbit.inclination === null ? "не указано" : `${orbit.inclination}°`}</p>
                <p className="card-likes">♥ {orbit.likeCount}</p>
                <span className="card-details">Подробнее</span>
              </div>
            </Link>
            <div className="card-footer">
              {user && orbit.isCreator ? (
                <button
                  type="button"
                  className="delete-button"
                  disabled={loading > 0}
                  onClick={() => void dispatch(deleteOrbit(orbit.id))}
                >
                  Удалить
                </button>
              ) : (
                <span aria-hidden="true" />
              )}
              <span className={`status${orbit.status === "Черновик" ? " status-draft" : ""}`}>
                {orbit.status}
              </span>
            </div>
          </article>
        ))}
      </div>
      {!loading && !error && items.length === 0 && (
        <p className="empty-grid">По этому фильтру орбит нет.</p>
      )}
      <OrbitPagination
        currentPage={currentPage}
        totalPages={totalPages}
        disabled={loading > 0}
        onChange={changePage}
      />
    </main>
  );
}
