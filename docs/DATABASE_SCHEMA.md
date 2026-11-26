# MOTIF — Database schema

PostgreSQL 15+. Prisma is the single source of truth (`prisma/schema.prisma`); the initial migration adds full-text search objects that Prisma cannot express.

## Entity map

```text
User ─┬─< Post ─< Image
      ├─< Collection ─< CollectionItem >─ Post
      ├─< Like >─ Post
      ├─< Comment >─ Post
      ├─< Follow (follower / following)
      ├─< Notification
      ├─< SavedPalette
      ├─< StickerProject
      ├─< RemixProject
      ├─< Report (reporter / target user / target post)
      ├─< Block
      └─< UserInterest >─ Category

Category ─< Post
Post ─< PostTag >─ Tag
```

## Core constraints

- `User.email`, `User.username`, `Category.slug`, `Tag.slug` and `Collection.shareToken` are unique.
- `Like`, `Follow`, `Block`, `PostTag`, `UserInterest` use composite primary keys to prevent duplicates.
- Deleting a user cascades to owned content, likes, follows, notifications and tokens; reported content is anonymized rather than hard-deleted where moderation retention requires it.
- `Post.visibility` and `Post.status` are enums. Only `PUBLISHED + PUBLIC/UNLISTED` appears in explore; `PENDING_REVIEW` is visible to moderators and the owner but never enters public discovery.
- `CollectionItem.position` is an integer per collection; reorder happens in one transaction.
- All money-free counters (`likeCount`, `saveCount`, `commentCount`) are maintained transactionally with the relation write.

## Search

The migration adds a generated `search_vector` column on `Post`:

```sql
to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,''))
```

plus a GIN index and a trigram index on `title` for typo-tolerant partial matching. Queries use `websearch_to_tsquery`, with tag/category filters as relational predicates and a recency boost.

## Recommendation inputs

`UserInterest(categoryId, weight)` is updated from saves, likes, follows and explicit preferences. The modular engine combines:

| Signal | Weight |
| --- | --- |
| Saved posts' categories/tags | 0.30 |
| Followed creators | 0.20 |
| Declared/category interest | 0.20 |
| Tag overlap with recent interactions | 0.20 |
| Recency | 0.10 |

## Tool artifacts

- `SavedPalette.colors` is a JSON array of `{ hex, rgb, population }`.
- `StickerProject.settings` stores border, shadow, rotation, text and decoration state.
- `RemixProject.canvas` stores serializable Konva layers. Projects are drafts; exports happen in the browser and may also be uploaded as finished posts.

## Moderation

`Report` supports both user and post targets with `PENDING | REVIEWING | RESOLVED | DISMISSED` status. Only `ADMIN`/`MODERATOR` can change status or remove content. New submissions use `PENDING_REVIEW`; approval changes them to `PUBLISHED` and records `publishedAt`. Removed posts remain queryable for audit with `status=REMOVED` and are excluded from public surfaces.
