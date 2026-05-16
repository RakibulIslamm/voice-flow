import type { ToolSet } from "ai"

import type { ToolExecutionContext } from "../types.js"
import { bookAppointmentTool } from "./book-appointment.js"
import { bookReservationTool } from "./book-reservation.js"
import { checkAvailabilityTool } from "./check-availability.js"
import { logLeadTool } from "./log-lead.js"
import { transferToHumanTool } from "./transfer-to-human.js"

type TemplateId = "dental" | "restaurant" | "lead-qualifier" | "custom"

/**
 * The tool registry per template. The voice pipeline asks for tools by
 * template id; we wire only the ones each template's system prompt knows
 * about, so the LLM never hallucinates a tool that won't exist.
 */
export function getToolsForTemplate(
  template: TemplateId,
  ctx: ToolExecutionContext,
): ToolSet {
  switch (template) {
    case "dental":
      return {
        check_availability: checkAvailabilityTool(ctx),
        book_appointment: bookAppointmentTool(ctx),
        transfer_to_human: transferToHumanTool(ctx),
      }
    case "restaurant":
      return {
        check_availability: checkAvailabilityTool(ctx),
        book_reservation: bookReservationTool(ctx),
        transfer_to_human: transferToHumanTool(ctx),
      }
    case "lead-qualifier":
      return {
        log_lead: logLeadTool(ctx),
        transfer_to_human: transferToHumanTool(ctx),
      }
    case "custom":
    default:
      return {
        check_availability: checkAvailabilityTool(ctx),
        book_appointment: bookAppointmentTool(ctx),
        book_reservation: bookReservationTool(ctx),
        log_lead: logLeadTool(ctx),
        transfer_to_human: transferToHumanTool(ctx),
      }
  }
}
