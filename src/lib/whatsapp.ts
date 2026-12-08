export const STUDIO_WHATSAPP = {
  classes: "917305105037",
  classesDisplay: "+91 73051 05037",
  materials: "919094047777",
  materialsDisplay: "+91 90940 47777",
};

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function buildEnrollmentWhatsAppUrl(params: {
  referenceCode: string;
  studentName: string;
  courseTitle: string;
  learningMode: string;
  preferredSlot: string;
  isFreeTrial: boolean;
}): string {
  const kind = params.isFreeTrial ? "Free Aari Trial Class" : "Course Enrollment";
  const text = [
    `Hello Sarah Ann Aari Studio!`,
    `I just submitted a ${kind} request.`,
    `Ref ID: ${params.referenceCode}`,
    `Name: ${params.studentName}`,
    `Track: ${params.courseTitle}`,
    `Mode: ${params.learningMode}`,
    `Preferred Slot: ${params.preferredSlot}`,
    `Please confirm my slot.`,
  ].join("\n");

  return buildWhatsAppUrl(STUDIO_WHATSAPP.classes, text);
}

export function buildOrderWhatsAppUrl(params: {
  orderCode: string;
  customerName: string;
  pincode: string;
  totalInr: number;
  itemsSummary: string;
}): string {
  const text = [
    `Hello Sarah Ann Aari Materials!`,
    `I placed an Aari material order.`,
    `Order ID: ${params.orderCode}`,
    `Name: ${params.customerName}`,
    `Pincode: ${params.pincode}`,
    `Items: ${params.itemsSummary}`,
    `Total: Rs.${params.totalInr.toLocaleString("en-IN")}`,
    `Please share UPI & courier dispatch details.`,
  ].join("\n");

  return buildWhatsAppUrl(STUDIO_WHATSAPP.materials, text);
}

export function buildPortfolioWhatsAppUrl(title: string): string {
  const text = `Hello Sarah Ann Aari Studio! I loved the "${title}" bridal work in your portfolio and would like to inquire about custom blouse designing / learning this stitch.`;
  return buildWhatsAppUrl(STUDIO_WHATSAPP.classes, text);
}
