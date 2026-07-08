export async function GET() {
  return Response.json({
    status: 'UP',
    message: 'ReadyNest Collab Unified Serverless Environment is running smoothly',
    timestamp: new Date()
  });
}
