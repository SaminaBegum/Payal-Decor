const {
  findEmployeeProfileByUserId,
  updatePersonalProfile,
  updateProfilePhoto,
} = require("../models/employeeProfileModel");

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

const getMyProfile = async (req, res) => {
  try {
    const profile = await findEmployeeProfileByUserId(req.user.id);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "No employee profile is linked to this account.",
      });
    }

    return res.status(200).json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error("Get employee profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load your profile.",
    });
  }
};

const updateMyPersonalInfo = async (req, res) => {
  try {
    const { fullName, phone, address } = req.body || {};

    if (typeof fullName !== "string" || fullName.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Full name must be at least 2 characters.",
      });
    }

    const cleanName = fullName.trim();
    if (cleanName.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Full name must not exceed 150 characters.",
      });
    }

    const cleanPhone = phone != null ? String(phone).trim() : "";
    if (cleanPhone) {
      if (cleanPhone.length > 30 || !/^[0-9+\-\s()]{7,20}$/.test(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid phone number.",
        });
      }
    }

    const cleanAddress = address != null ? String(address).trim() : "";
    if (cleanAddress.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Address must not exceed 500 characters.",
      });
    }

    const profile = await updatePersonalProfile(req.user.id, {
      fullName: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
    });

    return res.status(200).json({
      success: true,
      message: "Personal details updated successfully.",
      profile,
    });
  } catch (error) {
    console.error("Update employee profile error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to update your personal details.",
    });
  }
};

const uploadMyProfilePhoto = async (req, res) => {
  try {
    const { profilePhoto } = req.body || {};

    if (profilePhoto === null || profilePhoto === "") {
      const profile = await updateProfilePhoto(req.user.id, null);
      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "No employee profile is linked to this account.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Profile photo removed successfully.",
        profile,
      });
    }

    if (typeof profilePhoto !== "string") {
      return res.status(400).json({
        success: false,
        message: "Please select a valid image file (PNG, JPG, WEBP, or GIF).",
      });
    }

    const trimmed = profilePhoto.trim();
    const match = trimmed.match(DATA_IMAGE_REGEX);
    if (!match) {
      return res.status(400).json({
        success: false,
        message: "Unsupported image format. Use PNG, JPG, WEBP, or GIF.",
      });
    }

    const byteSize = Buffer.byteLength(match[2], "base64");
    if (byteSize > MAX_PHOTO_BYTES) {
      return res.status(400).json({
        success: false,
        message: "Profile photo must be 2 MB or smaller.",
      });
    }

    const profile = await updateProfilePhoto(req.user.id, trimmed);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "No employee profile is linked to this account.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully.",
      profile,
    });
  } catch (error) {
    console.error("Upload profile photo error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update profile photo.",
    });
  }
};

module.exports = {
  getMyProfile,
  updateMyPersonalInfo,
  uploadMyProfilePhoto,
};
