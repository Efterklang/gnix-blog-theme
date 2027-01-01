## Flowchart

```mermaid
flowchart LR
  Draft --> Review
  Review -->|Approved| Published
  Review -->|Changes| Draft
```

## Sequence Diagram

```mermaid
sequenceDiagram
  actor Reader
  participant Site
  participant Cache
  Reader->>Site: Open article
  Site->>Cache: Fetch content
  Cache-->>Site: Content
  Site-->>Reader: Render page
```

## Class Diagram

```mermaid
classDiagram
  Article "1" --> "*" Tag
  class Article {
    +String title
    +publish()
  }
  class Tag {
    +String name
  }
```
