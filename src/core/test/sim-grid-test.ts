// # sim-grid-test.ts
import { expect } from 'chai';
import fs from '#test/fs.js';
import {
	Savegame,
	FileType,
	SimGridUint8,
	SimGridSint8,
	SimGridUint16,
	SimGridSint16,
	SimGridUint32,
	SimGridFloat32,
} from 'sc4/core';
import Stream from '../stream.js';
import { resource } from '#test/files.js';
import { SmartBuffer } from 'smart-arraybuffer';
import { compareUint8Arrays } from 'uint8array-extras';

describe('A SimGrid', function() {

	it('should parse & serialize correctly', function() {

		let source = resource('city - large developed.sc4');
		if (!fs.existsSync(source)) {
			this.skip();
			return;
		}
		let dbpf = new Savegame(fs.readFileSync(source));

		// Test for all types.
		let all = [
			FileType.SimGridUint8,
			FileType.SimGridSint8,
			FileType.SimGridUint16,
			FileType.SimGridSint16,
			FileType.SimGridUint32,
			FileType.SimGridFloat32,
		];

		for (let type of all) {

			let entry = dbpf.getByType(type);
			let grids = entry.read();

			// Check that we can find the power grid.
			if (type === FileType.SimGridUint8) {
				const POWER = 0x49d5bc86;
				let power = grids.find(grid => grid.dataId === POWER);
				expect(power).to.be.ok;
			}

			// Serialize each grid independently.
			for (let grid of grids) {
				let crc = grid.crc;
				let buff = SmartBuffer.fromBuffer(grid.toBuffer());
				expect(buff.readUInt32LE(4)).to.equal(crc);
			}

			// Check the entire grid.
			let check = entry.decompress();
			expect(compareUint8Arrays(check, entry.toBuffer())).to.equal(0);

		}

	});

	describe('#constructor()', function() {

		it('creates an empty grid without options', function() {
			let grid = new SimGridUint8();
			expect(grid.xSize).to.equal(0);
			expect(grid.zSize).to.equal(0);
			expect(grid.data).to.be.an.instanceOf(Uint8Array);
			expect(grid.data).to.have.length(0);
		});

		it('creates a square grid from a single size', function() {
			let grid = new SimGridUint8({ size: 64 });
			expect(grid.xSize).to.equal(64);
			expect(grid.zSize).to.equal(64);
			expect(grid.data).to.have.length(64*64);
		});

		it('creates a grid from explicit dimensions', function() {
			let grid = new SimGridUint8({ xSize: 32, zSize: 32 });
			expect(grid.xSize).to.equal(32);
			expect(grid.zSize).to.equal(32);
			expect(grid.data).to.have.length(32*32);
		});

		it('assumes a square when only one dimension is given', function() {
			let x = new SimGridUint8({ xSize: 16 });
			expect(x.zSize).to.equal(16);
			expect(x.data).to.have.length(16*16);
			let z = new SimGridUint8({ zSize: 8 });
			expect(z.xSize).to.equal(8);
			expect(z.data).to.have.length(8*8);
		});

		it('figures out the size from a plain array', function() {
			let grid = new SimGridSint16({ data: new Array(64*64).fill(-5) });
			expect(grid.xSize).to.equal(64);
			expect(grid.zSize).to.equal(64);
			expect(grid.data).to.be.an.instanceOf(Int16Array);
			expect(grid.data[0]).to.equal(-5);
		});

		it('keeps a typed array as-is', function() {
			let data = new Float32Array(32*32);
			let grid = new SimGridFloat32({ data });
			expect(grid.data).to.equal(data);
			expect(grid.xSize).to.equal(32);
		});

		it('throws when the size cannot be derived from the data', function() {
			expect(() => new SimGridUint8({ data: [1, 2, 3] })).to.throw(RangeError);
		});

		it('throws when the data does not match the dimensions', function() {
			expect(() => new SimGridUint8({ size: 4, data: new Array(15).fill(0) })).to.throw(RangeError);
		});

		it('derives the resolution exponent', function() {
			let grid = new SimGridUint8({ size: 32, resolution: 2 });
			expect(grid.resolution).to.equal(2);
			expect(grid.resolutionExponent).to.equal(1);
		});

		it('uses the right typed array for every grid type', function() {
			let cases = [
				[SimGridUint8, Uint8Array],
				[SimGridSint8, Int8Array],
				[SimGridUint16, Uint16Array],
				[SimGridSint16, Int16Array],
				[SimGridUint32, Uint32Array],
				[SimGridFloat32, Float32Array],
			] as const;
			for (let [Grid, TypedArray] of cases) {
				let grid = new Grid({ size: 4 });
				expect(grid.data, Grid.name).to.be.an.instanceOf(TypedArray);
				expect(grid.data, Grid.name).to.have.length(16);
			}
		});

		it('survives a serialize & parse round trip', function() {
			let data = Array.from({ length: 16*16 }, (_, i) => i % 256);
			let grid = new SimGridUint8({ data, dataId: 0x12345678 });
			let parsed = new SimGridUint8().parse(new Stream(grid.toBuffer()));
			expect(parsed.xSize).to.equal(16);
			expect(parsed.zSize).to.equal(16);
			expect(parsed.dataId).to.equal(0x12345678);
			expect([...parsed.data]).to.eql(data);
		});

	});

});
