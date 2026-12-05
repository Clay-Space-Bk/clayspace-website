import { StaticImageData } from "next/image";

export interface ProductDT {
  id: number;
  title: string;
  price: number;
  image: StaticImageData;
  alt: string;
  delay?: string;
  quantity: number;
  link:string;
  /** No photo yet: show this café line icon on a tile instead of `image`. */
  cafeIcon?: import("@/components/clayspace/CafeIcons").CafeIconName;
  /** No photo yet: show the Clay Space logo on a tile instead of `image`. */
  logoTile?: boolean;
}

// product modal image data type
export interface ProductImage {
  id: string;
  main: StaticImageData;
  thumbnail: StaticImageData;
  alt: string;
}