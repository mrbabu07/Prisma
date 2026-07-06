import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";
import { env } from "../src/config/env";

const prisma = new PrismaClient();

async function main() {
  const sharedPassword = await bcrypt.hash("Demo123!", 12);
  const adminPassword = await bcrypt.hash(env.ADMIN_PASSWORD, 12);

  await prisma.user.upsert({
    where: { email: env.ADMIN_EMAIL },
    update: { name: "RentNest Admin", passwordHash: adminPassword, role: Role.ADMIN, isActive: true },
    create: { name: "RentNest Admin", email: env.ADMIN_EMAIL, passwordHash: adminPassword, role: Role.ADMIN },
  });

  const landlord = await prisma.user.upsert({
    where: { email: "landlord@rentnest.com" },
    update: { name: "Demo Landlord", passwordHash: sharedPassword, role: Role.LANDLORD, isActive: true },
    create: { name: "Demo Landlord", email: "landlord@rentnest.com", passwordHash: sharedPassword, phone: "+8801700000001", role: Role.LANDLORD },
  });

  await prisma.user.upsert({
    where: { email: "tenant@rentnest.com" },
    update: { name: "Demo Tenant", passwordHash: sharedPassword, role: Role.TENANT, isActive: true },
    create: { name: "Demo Tenant", email: "tenant@rentnest.com", passwordHash: sharedPassword, phone: "+8801700000002", role: Role.TENANT },
  });

  const properties = [
    {
      id: "cm00000000000000000000001",
      title: "Sunny Two Bedroom Apartment",
      description: "A bright and airy apartment near public transport with a quiet balcony and secure entrance.",
      address: "House 12, Road 7, Dhanmondi",
      city: "Dhaka",
      bedrooms: 2,
      bathrooms: 2,
      rent: 320,
      securityFee: 320,
      images: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267"],
      amenities: ["WiFi", "Generator", "Parking", "Balcony"],
    },
    {
      id: "cm00000000000000000000002",
      title: "Modern Family Home",
      description: "A spacious family residence with natural light, a fitted kitchen, and convenient neighborhood access.",
      address: "Block C, Bashundhara Residential Area",
      city: "Dhaka",
      bedrooms: 3,
      bathrooms: 3,
      rent: 550,
      securityFee: 550,
      images: ["https://images.unsplash.com/photo-1564013799919-ab600027ffc6"],
      amenities: ["Air Conditioning", "Parking", "Elevator", "Security"],
    },
  ];

  for (const property of properties) {
    await prisma.property.upsert({
      where: { id: property.id },
      update: { ...property, ownerId: landlord.id },
      create: { ...property, ownerId: landlord.id },
    });
  }

  console.log("Seed complete");
  console.log(`Admin: ${env.ADMIN_EMAIL} / ${env.ADMIN_PASSWORD}`);
  console.log("Landlord: landlord@rentnest.com / Demo123!");
  console.log("Tenant: tenant@rentnest.com / Demo123!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
