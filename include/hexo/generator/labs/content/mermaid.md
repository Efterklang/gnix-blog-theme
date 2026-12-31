## Flowchart

```mermaid
flowchart TD
  A[Mermaid text] --> B{Flowchart?}
  B -- Yes --> C[Pele]
  B -- No --> D[Mermaid]
  C --> E([SVG])
  D --> E
```

## Sequence Diagram

```mermaid
sequenceDiagram
  autonumber
  actor Customer
  participant Web as Web app
  participant API as API gateway
  participant Bank
  Customer->>Web: Place order
  Web->>API: POST /orders
  activate API
  API->>Bank: Authorize payment
  Bank-->>API: Approved
  API-->>Web: 201 Created
  deactivate API
  Web-->>Customer: Order confirmed
  Note over Customer,Bank: One order, one transaction
```

## Class Diagram

```mermaid
---
title: Reef animal example
---
classDiagram
  note "From Turtle till Whale"
  Animal <|-- Turtle
  note for Turtle "can swim<br>can dive<br>can nest on beaches<br>can live for decades"
  Animal <|-- Shark
  Animal <|-- Whale
  Animal : +int age
  Animal : +String name
  Animal: +isMammal()
  Animal: +migrate()
  class Turtle{
    +String shellColor
    +swim()
    +nest()
  }
  class Shark{
    -int sizeInFeet
    -canHunt()
  }
  class Whale{
    +bool is_humpback
    +sing()
  }
```

## Entity Relationship

```mermaid
erDiagram
  CAR ||--o{ NAMED-DRIVER : allows
  CAR {
    string registrationNumber PK
    string make
    string model
    string[] parts
  }
  PERSON ||--o{ NAMED-DRIVER : is
  PERSON {
    string driversLicense PK "The license #"
    string(99) firstName "Only 99 characters are allowed"
    string lastName
    string phone UK
    int age
  }
  NAMED-DRIVER {
    string carRegistrationNumber PK, FK
    string driverLicense PK, FK
  }
  MANUFACTURER only one to zero or more CAR : makes
```

## State Diagram

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Submitted : submit
  state Review {
    [*] --> Screening
    Screening --> Decision
  }
  Submitted --> Review
  Review --> Published : approved
  Review --> Draft : rejected
  Published --> [*]
```

## Mindmap

```mermaid
mindmap
  id1["`**Pele** is the
goddess of volcanoes
Unicode works too: 🌋`"]
    id2["`She lives in **the** crater of Kīlauea... a *very old story* that is still told today`"]
    id3[Lava builds new land]
```

## Read More

- [Pele](https://pele.run/)
- [Examples](https://pele.run/examples)
- [Playground](https://pele.run/playground)
