"use client";
import { ProductDT } from "@/types/product.d-t";
import useGlobalContext from "@/hooks/useContext";
import CafeIcon from "@/components/clayspace/CafeIcons";
import Image from "next/image";
import Link from "next/link";

// Reusable Product Card Component
const SingleProductCard = ({ product }: { product: ProductDT }) => {
    const { addToCart } = useGlobalContext();

    const handleAdd = () => {
        addToCart({ id: product.id, title: product.title, price: product.price, image: product.image, link: product.link, quantity: 1 });
    };

    return (
        <div className="tp-product-item mb-30">
            <div className="tp-product-item-thumb">
                {/* Every thumb shares one aspect so rows line up; goods without a
                    photo yet get a cream tile (café icon or the logo). */}
                <Link href={product.link} style={{ display: "block", aspectRatio: "415 / 460", overflow: "hidden", borderRadius: "var(--cs-radius-card)" }}>
                    {product.cafeIcon || product.logoTile ? (
                        <div role="img" aria-label={product.alt}
                            style={{ width: "100%", height: "100%", background: "var(--cs-peach)", color: "var(--cs-oxblood)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            {product.cafeIcon
                                ? <CafeIcon name={product.cafeIcon} size="46%" />
                                : <Image src="/assets/img/logo/clayspace-logo.webp" alt="" width={240} height={176} style={{ width: "46%", height: "auto" }} />}
                        </div>
                    ) : (
                        <Image style={{ width: "100%", height: "100%", objectFit: "cover" }} src={product.image} alt={product.alt} className="w-100" />
                    )}
                </Link>

                <div className="tp-product-item-btn">
                    <button className="tp-action-btn" type="button" onClick={handleAdd}>
                        Add to cart
                    </button>
                </div>
            </div>
            <div className="tp-product-item-content d-flex justify-content-between align-content-center">
                <h4 className="tp-product-item-title">
                    <Link className="tp-line-black" href={product.link}>
                        {product.title}
                    </Link>
                </h4>
                <span className="tp-product-item-price">${product.price}</span>
            </div>
        </div>
    );
};

export default SingleProductCard;
