# Clay Space — Site Taxonomy

Derived from the running site (`localhost:3007`) and the route tree in `src/app`, on
2 September 2026. Every route below was requested and returned 200.

**Scale:** 117 exported pages, of which **43 are Clay Space** and **74 are the base theme template
demos** left over from the earlier scaffolding. Those pages are reachable but unlinked from the
Clay Space navigation.

---

## 1 · Navigation hierarchy

The rail (`src/components/clayspace/ClayNavRail.tsx`) is the site's real information
architecture — five top-level branches plus three utility rows.

| | Branch | Children |
| --- | --- | --- |
| — | *Sign Up / Sign In* | → `/login`, `/register` |
| — | *Search* | overlay |
| — | *Home* | `/` |
| 1 | **Membership** | Levels & Pricing · Apply for Membership · Amenities & Perks · Member Portal |
| 2 | **Classes** | Semester Classes · TryNight & ClayDate · Workshops · For Kids — All Classes · Clay Play After School · Clay Camp · TryDays & Kids Workshops · Clay Date · Kids Private Lessons & Parties · Student Portal |
| 3 | **Shop** | Shop All · Ceramics · Gift Cards · Outside Firing · Commissions |
| 4 | **Events** | Upcoming Events · Journal |
| 5 | **About** | Our Story · Meet the Team · Services & Firing · Centered in Equity · FAQ · Careers · Contact us |
| — | *Shopping Cart* | pinned footer row with live count |

---

## 2 · Pages by section

### Home
| Route | Title |
| --- | --- |
| `/` | Clay Space — Ceramic Center in Greenpoint, Brooklyn |

### About
| Route | Title |
| --- | --- |
| `/about` | Clay Space — About |
| `/our-story` | Clay Space — Our Story |
| `/team` | Clay Space — Meet the Team |
| `/amenities` | Clay Space — Amenities |
| `/centered-in-equity` | Clay Space — Centered in Equity |
| `/faq` | Clay Space — FAQ |
| `/careers` | Clay Space — Careers |
| `/contact` | Clay Space — Contact |

### Membership
| Route | Title |
| --- | --- |
| `/membership` | Clay Space — Membership |
| `/membership/apply` | Clay Space — Membership Application |
| `/member-portal` | Clay Space — Member Portal |

### Classes — adults
| Route | Title |
| --- | --- |
| `/classes` | Clay Space — Semester Classes |
| `/workshops` | Clay Space — Workshops |
| `/trynight` | Clay Space — Try Night |
| `/private-lessons-events` | Clay Space — Private Lessons & Events |
| `/learn` | Clay Space — Learn: Techniques & Tools |
| `/student-portal` | Clay Space — Student Portal |

### Classes — kids
| Route | Title |
| --- | --- |
| `/camps` | Clay Space — Classes for Kids |
| `/clay-camp` | Clay Space — Clay Camp |
| `/after-school-program` | Clay Space — Clay Play After School Program |
| `/trydays` | Clay Space — TryDays & Kids Workshops |
| `/clay-date` | Clay Space — Clay Date for Kids |
| `/private-lessons-events-kids` | Clay Space — Kids Private Lessons & Parties |

### Shop & services
| Route | Title |
| --- | --- |
| `/shop` | **the base theme - Shop Main** — still on an inherited title |
| `/ceramics` | Clay Space — Ceramics Shop |
| `/gift-cards` | Clay Space — Gift Cards |
| `/commissions` | Clay Space — Commission a Member Artist |
| `/firing-inquiry` | Clay Space — Outside Firing Inquiry |
| `/outside-firing-portal` | Clay Space — Outside Firing Portal |
| `/cafe` | Clay Space — Café |

### Events & writing
| Route | Title |
| --- | --- |
| `/events` | Clay Space — Events |
| `/journal` | Clay Space — Journal |

### Commerce & account
| Route | Title |
| --- | --- |
| `/cart` | Clay Space — Cart |
| `/checkout` | Clay Space — Checkout |
| `/account` | Clay Space — Your Account |
| `/my-account` | Clay Space — My Account |
| `/wishlist` | **"Wishlist Main"** (inherited title) — still on an inherited title |
| `/login` | Clay Space — Login |
| `/register` | Clay Space — Register |

### Internal
| Route | Title |
| --- | --- |
| `/style-guide` | Clay Space — Style Guide |
| `/job-application-form` | supports `/careers` |

---

## 3 · Findings

### Dead CTAs pointing at template routes
Live Clay Space pages link to inherited demo routes that carry no Clay Space content. These
are real defects, not export artifacts — the links 404 for a visitor if those template
pages are ever removed, and today they land on theme filler.

| Dangling link | Anchor text seen | Should go to |
| --- | --- | --- |
| `/shop-with-slider-light` | "Browse the shop", "Tools & Clay" | `/shop` |
| `/shop-details` | "25 lb Stoneware Clay", "ClayDate for Two", "Communal Membership — Monthly", "Handbuilding TryNight", "Independent Study Ceramics", "Coil & Slab — Semester" | product pages that do not exist yet |
| `/services` | "Outside Firing", "Register" | `/firing-inquiry` and `/register` respectively |

`/shop-with-slider-light` appears in shared chrome — it is referenced from nearly every
page on the site.

**Product detail pages do not exist.** Six named products link to a single template route.
A real `/shop/[product]` route is the missing piece.

### Two pages still carry the base theme titles
`/shop` and `/wishlist` render as inherited titles. These
are the browser tab and search-result titles.

### 74 inherited pages remain in the build
Portfolio, blog, agency and service demos ship with every build. They inflate build time
and output size, and are indexable if the site is deployed as-is. None are linked from the
Clay Space navigation.

### Portals are thin
`/member-portal`, `/student-portal` and `/outside-firing-portal` exist as routes. They are
the natural handoff points to Studio ONE rather than pages the marketing site should own
long-term.

---

## 4 · Static export

The site exports cleanly with `output: "export"` — no dynamic segments, no `next/headers`,
no route handlers, no server actions. `next/image` needs `images.unoptimized: true`.

`ClaySpace-website-V1` on the Desktop is that export, pruned to the Clay Space pages, with
the three dangling links above repointed so nothing 404s offline.
