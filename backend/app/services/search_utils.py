"""Utilities for Firestore server-side search and pagination."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Callable, TypeVar

from google.cloud.firestore_v1.aggregation import AggregationQuery

from app.schemas.common import PaginatedResponse

if TYPE_CHECKING:
    from google.cloud.firestore_v1.base_query import BaseQuery

T = TypeVar("T")


def generate_search_keywords(*values: str) -> list[str]:
    """Generate lowercase search tokens from field values.

    Produces whole-word tokens and character prefixes (min 3 chars) so that
    type-ahead search works at the Firestore level via ``array_contains``.
    """
    keywords: set[str] = set()
    for value in values:
        if not value:
            continue
        normalized = value.strip().lower()
        for sep in "/\\-_.@":
            normalized = normalized.replace(sep, " ")
        tokens = [t for t in normalized.split() if t]
        for token in tokens:
            keywords.add(token)
            for i in range(3, len(token)):
                keywords.add(token[:i])
    return sorted(keywords)


def paginate_query(
    base_query: BaseQuery,
    page: int,
    page_size: int,
    transform: Callable[[dict[str, Any]], T],
    order_field: str = "created_at",
) -> PaginatedResponse[T]:
    """Execute a Firestore query with true server-side offset/limit pagination.

    ``base_query`` must already have all where-clauses applied but NO
    ``order_by`` / ``offset`` / ``limit``.
    """
    agg = AggregationQuery(base_query)
    agg.count(alias="total")
    count_result = agg.get()
    total: int = count_result[0][0].value

    skip = (page - 1) * page_size
    docs = (
        base_query
        .order_by(order_field)
        .offset(skip)
        .limit(page_size)
        .get()
    )

    items: list[T] = [
        transform(doc.to_dict() or {})
        for doc in docs
        if doc.exists
    ]

    return PaginatedResponse(items=items, total=total, page=page, page_size=page_size)


def paginate_query_with_post_filter(
    base_query: BaseQuery,
    page: int,
    page_size: int,
    transform: Callable[[dict[str, Any]], T],
    post_filter: Callable[[T], bool],
    order_field: str = "created_at",
) -> PaginatedResponse[T]:
    """Firestore-narrowed query with Python post-filter for multi-word search.

    Used when ``array_contains`` handles the first keyword and remaining
    keywords are matched in Python from the already-narrowed result set.
    """
    docs = base_query.order_by(order_field).get()

    filtered: list[T] = []
    for doc in docs:
        if not doc.exists:
            continue
        item = transform(doc.to_dict() or {})
        if post_filter(item):
            filtered.append(item)

    total = len(filtered)
    skip = (page - 1) * page_size
    return PaginatedResponse(
        items=filtered[skip: skip + page_size],
        total=total,
        page=page,
        page_size=page_size,
    )
