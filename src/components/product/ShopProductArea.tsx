"use client"
import SingleProductCard from './subComponents/SingleProductCard';
import { productData } from '@/data/productData';
import { useMemo, useState } from 'react';
import Link from 'next/link';

/* The shop sells goods only — ceramics, clay, firing, café, merch. Classes,
   camps, parties and gift cards book on Sawyer, and memberships are applied
   for, so those products stay out of this grid (they still exist in
   productData for search and the class cards). */

type Cat = "Ceramics" | "Clay & firing" | "Café" | "Merch";
const SHOP: Record<number, Cat> = {
    13: "Ceramics", 17: "Ceramics",
    11: "Clay & firing", 15: "Clay & firing",
    14: "Café", 18: "Café",
    19: "Merch",
};
const CATS: Cat[] = ["Ceramics", "Clay & firing", "Café", "Merch"];
type Sort = "featured" | "low" | "high";
const SORTS: { value: Sort; label: string }[] = [
    { value: "featured", label: "Featured" },
    { value: "low", label: "Price: low to high" },
    { value: "high", label: "Price: high to low" },
];

const ShopProductArea = () => {
    const goods = useMemo(() => productData.filter((p) => SHOP[p.id]), []);
    const [cat, setCat] = useState<Cat | "All">("All");
    const [sort, setSort] = useState<Sort>("featured");
    const [isOpen, setIsOpen] = useState(false);

    const shown = useMemo(() => {
        const list = cat === "All" ? goods : goods.filter((p) => SHOP[p.id] === cat);
        if (sort === "featured") return list;
        return [...list].sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price));
    }, [goods, cat, sort]);

    const count = (c: Cat) => goods.filter((p) => SHOP[p.id] === c).length;
    const catBtn = (label: string, value: Cat | "All", n: number) => (
        <button
            key={value}
            type="button"
            onClick={() => setCat(value)}
            aria-pressed={cat === value}
            className={cat === value ? "active" : undefined}
            style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", cursor: "pointer", marginRight: 22, opacity: cat === value ? 1 : .55, fontWeight: cat === value ? 700 : 500 }}
        >
            {label} ({n})
        </button>
    );

    return (
        <div className="tp-product-ptb pt-200 pb-100">
            <div className="container container-1750">
                <div className="row">
                    <div className="col-lg-12">
                        <div className="tp-product-heading mb-50">
                            <div className="tp-shop-category-title-box">
                                <span className="tp-shop-section-subtitle mb-10">[ Shop ]</span>
                                <h4 className="tp-shop-section-title">Our products</h4>
                                <p style={{ margin: "14px 0 0", maxWidth: 620, color: "color-mix(in srgb, var(--cs-oxblood) 70%, transparent)" }}>
                                    Clay, firing, finished work and café, for pickup at 275 Calyer Street. Looking for classes or gift cards?{" "}
                                    <Link href="/classes" style={{ fontWeight: "var(--cs-weight-bold)", textDecoration: "underline" }}>Book a class</Link> or{" "}
                                    <Link href="/gift-cards" style={{ fontWeight: "var(--cs-weight-bold)", textDecoration: "underline" }}>buy a gift card</Link>.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="col-lg-8">
                        <div className="tp-product-cats pb-40" role="group" aria-label="Filter by category">
                            {catBtn("All", "All", goods.length)}
                            {CATS.map((c) => catBtn(c, c, count(c)))}
                        </div>
                    </div>
                    <div className="col-lg-4">
                        <div className="tp-product-filter-wrap d-flex justify-content-lg-end align-items-center pb-40">
                            <div className="tp-product-filter-select">
                                <div id="customSelect" className={`custom-select ${isOpen ? "active" : ""}`}>
                                    <button
                                        type="button"
                                        className={`selected ${isOpen ? "open" : ""}`}
                                        aria-haspopup="listbox"
                                        aria-expanded={isOpen}
                                        onClick={() => setIsOpen(!isOpen)}
                                        style={{ background: "none", border: 0, font: "inherit", color: "inherit", width: "100%", textAlign: "left" }}
                                    >
                                        {SORTS.find((s) => s.value === sort)!.label}<span className="arrow"></span>
                                    </button>
                                    {isOpen && (
                                        <ul className="options" role="listbox">
                                            {SORTS.map((s) => (
                                                <li key={s.value} role="option" aria-selected={sort === s.value}
                                                    onClick={() => { setSort(s.value); setIsOpen(false); }}>
                                                    {s.label}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="row">
                    {shown.map((product) => (
                        <div key={product.id} className="col-xl-3 col-lg-4 col-sm-6" data-delay={product.delay}>
                            <SingleProductCard product={product} />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ShopProductArea;
