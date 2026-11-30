import { createCoffeeTypeEndpoint, deleteCoffeeTypeEndpoint, updateCoffeeTypeEndpoint } from "@/server/catalog/endpoints";
import { defineEndpoint } from "@/server/http/define-endpoint";

export const POST = defineEndpoint(createCoffeeTypeEndpoint);
export const PATCH = defineEndpoint(updateCoffeeTypeEndpoint);
export const DELETE = defineEndpoint(deleteCoffeeTypeEndpoint);
