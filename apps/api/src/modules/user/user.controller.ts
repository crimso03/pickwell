
import type { Request, Response } from "express";

import * as userService from "./user.service.js";

import { AppError } from "../../utils/AppError.js";
import { clearRefreshTokenCookie } from "../../utils/cookie.js";
import { addressIdSchema } from "./user.validation.js";

function getUserId(req: Request): string {
  if (!req.auth) {
    throw new AppError(401, "Authentication required");
  }

  return req.auth.userId;
}

// Get profile
export async function getProfileController(
  req: Request,
  res: Response
) {
  const user = await userService.getProfile(
    getUserId(req)
  );

  res.status(200).json({
    success: true,
    data: { user },
  });
}

// Update profile
export async function updateProfileController(
  req: Request,
  res: Response
) {
  const user = await userService.updateProfile(
    getUserId(req),
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    data: { user },
  });
}

// Change password
export async function changePasswordController(
  req: Request,
  res: Response
) {
  await userService.changePassword(
    getUserId(req),
    req.body
  );

  clearRefreshTokenCookie(res);

  res.status(200).json({
    success: true,
    message:
      "Password changed successfully. Please log in again.",
  });
}

// Get all addresses
export async function getAddressesController(
  req: Request,
  res: Response
) {
  const addresses = await userService.getAddresses(
    getUserId(req)
  );

  res.status(200).json({
    success: true,
    data: { addresses },
  });
}

// Create address
export async function createAddressController(
  req: Request,
  res: Response
) {
  const address = await userService.createAddress(
    getUserId(req),
    req.body
  );

  res.status(201).json({
    success: true,
    message: "Address created successfully",
    data: { address },
  });
}

// Update address
export async function updateAddressController(
  req: Request,
  res: Response
) {
  const addressId = addressIdSchema.parse(req.params.id);

  const address = await userService.updateAddress(
    getUserId(req),
    addressId,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Address updated successfully",
    data: { address },
  });
}

// Delete address
export async function deleteAddressController(
  req: Request,
  res: Response
) {
  const addressId = addressIdSchema.parse(req.params.id);

  await userService.deleteAddress(
    getUserId(req),
    addressId
  );

  res.status(200).json({
    success: true,
    message: "Address deleted successfully",
  });
}

// Set default address
export async function setDefaultAddressController(
  req: Request,
  res: Response
) {
  const addressId = addressIdSchema.parse(req.params.id);

  const address = await userService.setDefaultAddress(
    getUserId(req),
    addressId
  );

  res.status(200).json({
    success: true,
    message: "Default address updated",
    data: { address },
  });
}
