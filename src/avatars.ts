import apple from "./assets/avatar/apple.webp";
import avocado from "./assets/avatar/avocado.webp";
import banana from "./assets/avatar/banana.webp";
import bear from "./assets/avatar/bear.webp";
import bunny from "./assets/avatar/bunny.webp";
import car from "./assets/avatar/car.webp";
import cat from "./assets/avatar/cat.webp";
import cherry from "./assets/avatar/cherry.webp";
import dinoMath from "./assets/avatar/dino-math.webp";
import dino from "./assets/avatar/dino.webp";
import duckling from "./assets/avatar/duckling.webp";
import fox from "./assets/avatar/fox.webp";
import frog from "./assets/avatar/frog.webp";
import lion from "./assets/avatar/lion.webp";
import orange from "./assets/avatar/orange.webp";
import panda from "./assets/avatar/panda.webp";
import pineapple from "./assets/avatar/pineapple.webp";
import puppy from "./assets/avatar/puppy.webp";
import robot from "./assets/avatar/robot.webp";
import rocket from "./assets/avatar/rocket.webp";
import star from "./assets/avatar/star.webp";
import strawberry from "./assets/avatar/strawberry.webp";
import teddy from "./assets/avatar/teddy.webp";
import watermelon from "./assets/avatar/watermelon.webp";

export interface AvatarOption {
  id: string;
  label: string;
  src: string;
}

export const AVATARS: readonly AvatarOption[] = [
  { id: "panda", label: "Gấu trúc", src: panda },
  { id: "dino", label: "Khủng long xanh", src: dino },
  { id: "dino-math", label: "Khủng long nhỏ", src: dinoMath },
  { id: "fox", label: "Cáo cam", src: fox },
  { id: "bear", label: "Gấu con", src: bear },
  { id: "lion", label: "Sư tử con", src: lion },
  { id: "puppy", label: "Cún vàng", src: puppy },
  { id: "cat", label: "Mèo mướp", src: cat },
  { id: "bunny", label: "Thỏ trắng", src: bunny },
  { id: "duckling", label: "Vịt con", src: duckling },
  { id: "frog", label: "Ếch xanh", src: frog },
  { id: "teddy", label: "Gấu bông", src: teddy },
  { id: "robot", label: "Rô-bốt", src: robot },
  { id: "rocket", label: "Tên lửa", src: rocket },
  { id: "car", label: "Xe hơi đỏ", src: car },
  { id: "star", label: "Ngôi sao", src: star },
  { id: "apple", label: "Táo đỏ", src: apple },
  { id: "cherry", label: "Quả anh đào", src: cherry },
  { id: "strawberry", label: "Dâu tây", src: strawberry },
  { id: "watermelon", label: "Dưa hấu", src: watermelon },
  { id: "orange", label: "Quả cam", src: orange },
  { id: "banana", label: "Quả chuối", src: banana },
  { id: "pineapple", label: "Dứa kính râm", src: pineapple },
  { id: "avocado", label: "Quả bơ", src: avocado },
];

export const DEFAULT_AVATAR_ID = AVATARS[0].id;

const AVATAR_MAP = new Map(AVATARS.map((a) => [a.id, a]));

export function isAvatarId(id: unknown): id is string {
  return typeof id === "string" && AVATAR_MAP.has(id);
}

export function avatarById(id: string): AvatarOption {
  return AVATAR_MAP.get(id) ?? AVATARS[0];
}
