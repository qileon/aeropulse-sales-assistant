// Content module: picks the aircraft to offer and what to say about it.
const Content = (() => {
  // Next class up within the segment, or the same class for owners of the top one.
  function recommendAircraft(segment, lastAircraft, catalog) {
    const options = catalog.filter((a) => a.segment === segment).sort((a, b) => a.classRank - b.classRank);
    return options.find((a) => a.classRank === lastAircraft.classRank + 1) ?? options[options.length - 1];
  }

  function talkingPoint(result, owned, offered, decision) {
    const age = result.yearsSinceLast.toFixed(1);
    const offer =
      offered.id === owned.id
        ? `a newer ${offered.model}`
        : `the ${offered.model}, which offers ${offered.seats} seats and ${offered.rangeNm.toLocaleString("en-US")} nm of range`;
    if (decision.queue === "Paused") {
      return `Do not contact them before ${decision.until}. When that time comes, ask how the ${owned.model} is doing.`;
    }
    if (decision.queue === "Interested") {
      return `They already showed interest, so move to specifics. Discuss ${offer} and suggest a next step.`;
    }
    if (decision.queue === "Overdue") {
      return `First ask whether they still fly their ${owned.model}, since they may have bought elsewhere. If they do, introduce ${offer}.`;
    }
    if (result.status === "Due") {
      return `Their ${owned.model} is ${age} years into ownership, around when they usually change. Ask how it has served them, then introduce ${offer}.`;
    }
    if (result.status === "Warming") {
      return `They are not ready to buy yet. Keep it light, ask how the ${owned.model} is doing, and mention ${offer}.`;
    }
    return `No outreach needed yet. Review again closer to ${result.predictedNext}, when ${offer} would be the natural offer.`;
  }

  return { recommendAircraft, talkingPoint };
})();

if (typeof module !== "undefined") module.exports = Content;
